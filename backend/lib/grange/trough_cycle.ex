defmodule Grange.TroughCycle do
  @moduledoc """
  Resolves day/night trough consumption, empty-bucket returns, trough transfers,
  and animal runaway checks when a full day/night cycle completes or is slept.
  """

  import Ecto.Query

  alias Grange.{
    DayNight,
    FarmAnimal,
    FarmCatalysts,
    FarmRecord,
    FarmTrough,
    FarmTroughs,
    Repo
  }

  @doc "Consumes due troughs and checks for runaway animals. Returns affected owners."
  @spec resolve_due(integer()) :: [String.t()]
  def resolve_due(now_ms) do
    due =
      from(t in FarmTrough,
        where: t.stock > 0 and not is_nil(t.next_cycle_at) and t.next_cycle_at <= ^now_ms
      )
      |> Repo.all()

    consumed_owners = consume_troughs(due, now_ms)

    unfed_owners =
      from(a in FarmAnimal, where: not is_nil(a.unfed_since), select: a.owner, distinct: true)
      |> Repo.all()

    affected = Enum.uniq(consumed_owners ++ unfed_owners)
    Enum.each(affected, &FarmTroughs.assign_animals(&1, now_ms))

    runaway_owners = process_runaways(now_ms)
    Enum.uniq(consumed_owners ++ runaway_owners) |> Enum.sort()
  end

  @doc "Advances all active troughs and unfed timers by one cycle (e.g. sleep skip)."
  @spec resolve_all(integer()) :: [String.t()]
  def resolve_all(now_ms \\ System.system_time(:millisecond)) do
    resolve_scope(nil, now_ms)
  end

  @doc "Advances one owner's active troughs and unfed timers by one cycle."
  @spec resolve_owner(String.t(), integer()) :: [String.t()]
  def resolve_owner(owner, now_ms \\ System.system_time(:millisecond)) do
    resolve_scope(owner, now_ms)
  end

  defp resolve_scope(owner, now_ms) do
    troughs = from(t in FarmTrough, where: t.stock > 0)
    troughs = if owner, do: where(troughs, [t], t.owner == ^owner), else: troughs

    troughs
    |> Repo.all()
    |> Enum.each(fn t ->
      t |> Ecto.Changeset.change(next_cycle_at: now_ms) |> Repo.update!()
    end)

    animals = from(a in FarmAnimal, where: not is_nil(a.unfed_since))
    animals = if owner, do: where(animals, [a], a.owner == ^owner), else: animals

    animals
    |> Repo.all()
    |> Enum.each(fn a ->
      shifted = a.unfed_since - DayNight.cycle_ms()
      a |> Ecto.Changeset.change(unfed_since: shifted) |> Repo.update!()
    end)

    resolve_due(now_ms)
  end

  @doc "Clears a persisted runaway notice after the owner acknowledges it."
  @spec dismiss_notice(String.t()) :: :ok
  def dismiss_notice(owner) do
    case Repo.get(FarmRecord, owner) do
      nil -> :ok
      farm -> farm |> Ecto.Changeset.change(runaway_notice: nil) |> Repo.update!()
    end

    :ok
  end

  defp consume_troughs(troughs, now_ms) do
    troughs
    |> Enum.filter(&has_connected_animals?/1)
    |> Enum.map(fn trough ->
      consume_one(trough, now_ms)
      trough.owner
    end)
    |> Enum.uniq()
  end

  defp consume_one(trough, now_ms) do
    next_stock = trough.stock - 1

    next_empty =
      if trough.kind == "water", do: trough.empty_buckets + 1, else: trough.empty_buckets

    next_at = if next_stock > 0, do: FarmCatalysts.next_dawn_ms(now_ms), else: nil

    trough
    |> Ecto.Changeset.change(stock: next_stock, empty_buckets: next_empty, next_cycle_at: next_at)
    |> Repo.update!()
  end

  defp has_connected_animals?(%{id: id, owner: owner, kind: "feeding"}) do
    Repo.exists?(from(a in FarmAnimal, where: a.owner == ^owner and a.feeding_trough_id == ^id))
  end

  defp has_connected_animals?(%{id: id, owner: owner, kind: "water"}) do
    Repo.exists?(from(a in FarmAnimal, where: a.owner == ^owner and a.water_trough_id == ^id))
  end

  defp process_runaways(now_ms) do
    deadline = now_ms - DayNight.cycle_ms()

    starved =
      from(a in FarmAnimal, where: not is_nil(a.unfed_since) and a.unfed_since <= ^deadline)
      |> Repo.all()

    starved
    |> Enum.group_by(& &1.owner)
    |> Enum.map(fn {owner, animals} ->
      Repo.transaction(fn ->
        Enum.each(animals, &Repo.delete!/1)
        record_runaway_notice(owner, animals, now_ms)
      end)

      owner
    end)
  end

  defp record_runaway_notice(owner, animals, now_ms) do
    farm = Repo.get!(FarmRecord, owner)
    prev = farm.runaway_notice || %{}
    prev_count = Map.get(prev, "count") || Map.get(prev, :count) || 0
    prev_species = Map.get(prev, "species") || Map.get(prev, :species) || []
    new_species = Enum.map(animals, & &1.species)

    notice = %{
      "count" => prev_count + length(animals),
      "species" => Enum.uniq(prev_species ++ new_species),
      "at" => now_ms
    }

    farm |> Ecto.Changeset.change(runaway_notice: notice) |> Repo.update!()
  end
end
