defmodule Grange.FarmTroughs do
  @moduledoc """
  Persists feeding and water troughs, manages stackable stock and returned empty
  buckets, and assigns up to 3 placed animals per trough.
  """

  import Ecto.Query

  alias Grange.{
    FarmAnimal,
    FarmCatalysts,
    FarmRecord,
    FarmTrough,
    Land,
    PlayerItems,
    Repo,
    Tile
  }

  @max_animals 3
  @kinds ~w(feeding water)

  @doc "Lists every trough on `owner`'s farm with its connected animals."
  @spec list(String.t()) :: [map()]
  def list(owner) do
    troughs = Repo.all(from(t in FarmTrough, where: t.owner == ^owner, order_by: t.id))
    animals = Repo.all(from(a in FarmAnimal, where: a.owner == ^owner, order_by: a.id))

    Enum.map(troughs, fn t ->
      connected =
        animals
        |> Enum.filter(&(trough_id(&1, t.kind) == t.id))
        |> Enum.map(&%{id: &1.id, species: &1.species})

      %{
        id: t.id,
        kind: t.kind,
        x: t.x,
        y: t.y,
        stock: t.stock,
        empty_buckets: t.empty_buckets,
        connected_animals: connected
      }
    end)
  end

  @doc "Places a feeding or water trough, spending one from the farm's supply."
  @spec place(String.t(), String.t(), integer(), integer()) :: :ok | {:error, String.t()}
  def place(owner, kind, x, y) when kind in @kinds do
    farm = Repo.get!(FarmRecord, owner)
    supply = supply_for(farm, kind)

    cond do
      supply <= 0 ->
        {:error, "no #{kind} troughs left"}

      not Land.owned?(x, y, farm.land_level) ->
        {:error, "buy this land from the mayor first"}

      occupied?(owner, x, y) ->
        {:error, "that spot is occupied"}

      true ->
        do_place(farm, kind, supply, x, y)
    end
  end

  def place(_owner, _kind, _x, _y), do: {:error, "unknown trough kind"}

  defp do_place(farm, kind, supply, x, y) do
    Repo.transaction(fn ->
      Repo.insert!(%FarmTrough{owner: farm.owner, kind: kind, x: x, y: y})

      farm
      |> Ecto.Changeset.change(%{supply_field(kind) => supply - 1})
      |> Repo.update!()

      assign_animals(farm.owner)
    end)

    :ok
  end

  @doc "Removes a trough, returning its stock/empty buckets and the trough itself."
  @spec remove(String.t(), integer(), integer()) :: :ok | {:error, String.t()}
  def remove(owner, x, y) do
    case Repo.get_by(FarmTrough, owner: owner, x: x, y: y) do
      nil ->
        {:error, "no trough here"}

      trough ->
        Repo.transaction(fn ->
          return_contents(owner, trough)
          clear_animal_links(owner, trough)
          Repo.delete!(trough)

          farm = Repo.get!(FarmRecord, owner)
          field = supply_field(trough.kind)

          farm
          |> Ecto.Changeset.change(%{field => Map.fetch!(farm, field) + 1})
          |> Repo.update!()

          assign_animals(owner)
        end)

        :ok
    end
  end

  @doc "Adds `count` bags of feed or water buckets to a trough."
  @spec add_stock(String.t(), integer(), integer()) :: :ok | {:error, String.t()}
  def add_stock(owner, trough_id, count \\ 1)
      when is_integer(trough_id) and is_integer(count) and count > 0 do
    case Repo.get_by(FarmTrough, id: trough_id, owner: owner) do
      nil -> {:error, "trough not found"}
      trough -> do_add_stock(owner, trough, count)
    end
  end

  defp do_add_stock(owner, trough, count) do
    item = if trough.kind == "feeding", do: "animal-feed", else: "water-bucket"

    Repo.transaction(fn -> apply_stock(owner, trough, item, count) end)
    |> case do
      {:ok, _} -> :ok
      {:error, reason} -> {:error, reason}
    end
  end

  defp apply_stock(owner, trough, item, count) do
    case PlayerItems.remove(owner, item, count) do
      :ok ->
        now = System.system_time(:millisecond)
        next_at = trough.next_cycle_at || FarmCatalysts.next_dawn_ms(now)

        trough
        |> Ecto.Changeset.change(stock: trough.stock + count, next_cycle_at: next_at)
        |> Repo.update!()

        assign_animals(owner, now)

      {:error, reason} ->
        Repo.rollback(reason)
    end
  end

  @doc "Moves returned empty buckets from a water trough to the owner's inventory."
  @spec collect_empty_buckets(String.t(), integer()) :: :ok | {:error, String.t()}
  def collect_empty_buckets(owner, trough_id) when is_integer(trough_id) do
    case Repo.get_by(FarmTrough, id: trough_id, owner: owner, kind: "water") do
      nil ->
        {:error, "water trough not found"}

      %{empty_buckets: count} when count <= 0 ->
        {:error, "no empty buckets to collect"}

      trough ->
        Repo.transaction(fn ->
          PlayerItems.add(owner, "empty-bucket", trough.empty_buckets)
          trough |> Ecto.Changeset.change(empty_buckets: 0) |> Repo.update!()
        end)

        :ok
    end
  end

  @doc """
  Connects unassigned animals to available troughs, transfers animals off empty
  troughs onto unused stocked troughs, and refreshes `unfed_since`.
  """
  @spec assign_animals(String.t(), integer()) :: :ok
  def assign_animals(owner, now \\ System.system_time(:millisecond)) do
    troughs = Repo.all(from(t in FarmTrough, where: t.owner == ^owner, order_by: t.id))
    db_animals = Repo.all(from(a in FarmAnimal, where: a.owner == ^owner, order_by: a.id))
    reassign_all(db_animals, troughs, now)
    :ok
  end

  defp reassign_all(db_animals, troughs, now) do
    animals =
      db_animals
      |> assign_kind(Enum.filter(troughs, &(&1.kind == "feeding")), "feeding")
      |> assign_kind(Enum.filter(troughs, &(&1.kind == "water")), "water")

    persist_all(db_animals, animals, troughs, now)
  end

  defp persist_all(db_animals, animals, troughs, now) do
    by_id = Map.new(db_animals, &{&1.id, &1})
    stocked_ids = troughs |> Enum.filter(&(&1.stock > 0)) |> MapSet.new(& &1.id)
    Enum.each(animals, &persist_assignment(Map.fetch!(by_id, &1.id), &1, stocked_ids, now))
  end

  defp persist_assignment(orig, updated, stocked_ids, now) do
    supplied? =
      MapSet.member?(stocked_ids, updated.feeding_trough_id) and
        MapSet.member?(stocked_ids, updated.water_trough_id)

    next_unfed = if supplied?, do: nil, else: orig.unfed_since || now

    orig
    |> Ecto.Changeset.change(
      feeding_trough_id: updated.feeding_trough_id,
      water_trough_id: updated.water_trough_id,
      unfed_since: next_unfed
    )
    |> Repo.update!()
  end

  defp assign_kind(animals, troughs, kind) do
    valid_ids = MapSet.new(troughs, & &1.id)

    animals
    |> Enum.map(&drop_stale_trough(&1, kind, valid_ids))
    |> transfer_from_empty(troughs, kind)
    |> fill_unassigned(troughs, kind)
  end

  defp drop_stale_trough(animal, kind, valid_ids) do
    tid = trough_id(animal, kind)
    if tid && MapSet.member?(valid_ids, tid), do: animal, else: set_trough_id(animal, kind, nil)
  end

  defp transfer_from_empty(animals, troughs, kind) do
    unused_full =
      Enum.filter(troughs, fn t ->
        t.stock > 0 and not Enum.any?(animals, &(trough_id(&1, kind) == t.id))
      end)

    empty_used =
      Enum.filter(troughs, fn t ->
        t.stock == 0 and Enum.any?(animals, &(trough_id(&1, kind) == t.id))
      end)

    Enum.reduce(Enum.zip(empty_used, unused_full), animals, fn {src, dst}, acc ->
      Enum.map(acc, &move_if_match(&1, kind, src.id, dst.id))
    end)
  end

  defp move_if_match(animal, kind, src_id, dst_id) do
    if trough_id(animal, kind) == src_id, do: set_trough_id(animal, kind, dst_id), else: animal
  end

  defp fill_unassigned(animals, troughs, kind) do
    ordered = Enum.sort_by(troughs, fn t -> {if(t.stock > 0, do: 0, else: 1), t.id} end)

    Enum.reduce(animals, [], fn animal, acc ->
      acc ++ [assign_one(animal, acc, animals, ordered, kind)]
    end)
  end

  defp assign_one(animal, acc, animals, ordered, kind) do
    if trough_id(animal, kind) != nil do
      animal
    else
      all_so_far = acc ++ Enum.drop(animals, length(acc) + 1)
      target = pick_open_trough(ordered, all_so_far, kind)
      if target, do: set_trough_id(animal, kind, target.id), else: animal
    end
  end

  defp pick_open_trough(troughs, animals, kind) do
    Enum.find(troughs, fn t ->
      Enum.count(animals, &(trough_id(&1, kind) == t.id)) < @max_animals
    end)
  end

  defp return_contents(owner, %{kind: "feeding", stock: stock}) when stock > 0 do
    PlayerItems.add(owner, "animal-feed", stock)
  end

  defp return_contents(owner, %{kind: "water", stock: stock, empty_buckets: empty}) do
    if stock > 0, do: PlayerItems.add(owner, "water-bucket", stock)
    if empty > 0, do: PlayerItems.add(owner, "empty-bucket", empty)
  end

  defp return_contents(_owner, _trough), do: :ok

  defp clear_animal_links(owner, %{id: id, kind: "feeding"}) do
    from(a in FarmAnimal, where: a.owner == ^owner and a.feeding_trough_id == ^id)
    |> Repo.update_all(set: [feeding_trough_id: nil])
  end

  defp clear_animal_links(owner, %{id: id, kind: "water"}) do
    from(a in FarmAnimal, where: a.owner == ^owner and a.water_trough_id == ^id)
    |> Repo.update_all(set: [water_trough_id: nil])
  end

  defp occupied?(owner, x, y) do
    Repo.exists?(from(t in Tile, where: t.owner == ^owner and t.x == ^x and t.y == ^y)) or
      Repo.exists?(from(a in FarmAnimal, where: a.owner == ^owner and a.x == ^x and a.y == ^y)) or
      Repo.exists?(
        from(tr in FarmTrough, where: tr.owner == ^owner and tr.x == ^x and tr.y == ^y)
      )
  end

  defp trough_id(animal, "feeding"), do: animal.feeding_trough_id
  defp trough_id(animal, "water"), do: animal.water_trough_id

  defp set_trough_id(animal, "feeding", id), do: %{animal | feeding_trough_id: id}
  defp set_trough_id(animal, "water", id), do: %{animal | water_trough_id: id}

  defp supply_for(farm, "feeding"), do: farm.feeding_trough_count
  defp supply_for(farm, "water"), do: farm.water_trough_count

  defp supply_field("feeding"), do: :feeding_trough_count
  defp supply_field("water"), do: :water_trough_count
end
