defmodule Grange.FarmPropLedger do
  @moduledoc """
  Inventory ledger operations for carried, stored, and sold `Grange.FarmProp` rows.
  """

  import Ecto.Query
  alias Grange.{FarmProp, Repo}

  # Dynamic decoration source indices start here, clear of the fixed starter
  # props (0-17) and the brewery (100).
  @purchased_base 1000

  @doc "Adds `count` newly bought carried copies of `asset` to the owner."
  @spec purchase(String.t(), String.t(), pos_integer()) :: :ok
  def purchase(owner, asset, count) when is_integer(count) and count > 0 do
    base = next_index(owner)
    changes = purchase_rows(owner, asset, base, count)
    Repo.insert_all(FarmProp, changes, returning: false)
    :ok
  end

  @doc "Moves `count` carried copies of `asset` into the barn's stored state."
  @spec store(String.t(), String.t(), pos_integer()) :: :ok | {:error, String.t()}
  def store(owner, asset, count) when is_integer(count) and count > 0 do
    case carried_rows(owner, asset, count) do
      rows when length(rows) == count ->
        Enum.each(rows, fn prop ->
          prop
          |> Ecto.Changeset.change(carried: false, stored: true)
          |> Repo.update!()
        end)

        :ok

      _ ->
        {:error, "not enough #{asset}"}
    end
  end

  @doc "Moves `count` stored copies of `asset` back into the inventory."
  @spec unstow(String.t(), String.t(), pos_integer()) :: :ok | {:error, String.t()}
  def unstow(owner, asset, count) when is_integer(count) and count > 0 do
    rows =
      Repo.all(
        from(p in FarmProp,
          where: p.owner == ^owner and p.asset == ^asset and p.stored == true,
          order_by: p.source_index,
          limit: ^count
        )
      )

    if length(rows) < count do
      {:error, "not enough #{asset}"}
    else
      Enum.each(rows, fn prop ->
        prop
        |> Ecto.Changeset.change(carried: true, stored: false)
        |> Repo.update!()
      end)

      :ok
    end
  end

  @doc "Marks `count` carried copies of `asset` as sold back to the market."
  @spec remove(String.t(), String.t(), pos_integer()) :: :ok | {:error, String.t()}
  def remove(owner, asset, count) when is_integer(count) and count > 0 do
    case carried_rows(owner, asset, count) do
      rows when length(rows) == count ->
        Enum.each(rows, fn prop ->
          prop
          |> Ecto.Changeset.change(carried: false, sold: true)
          |> Repo.update!()
        end)

        :ok

      _ ->
        {:error, "not enough #{asset}"}
    end
  end

  @doc "Grants a single fixed-index prop (such as the brewery) if not yet placed."
  @spec grant_index(String.t(), integer(), String.t()) :: :ok | {:error, String.t()}
  def grant_index(owner, index, asset) do
    case Repo.one(from(p in FarmProp, where: p.owner == ^owner and p.source_index == ^index)) do
      nil ->
        Repo.insert!(%FarmProp{
          owner: owner,
          source_index: index,
          asset: asset,
          x: 0,
          y: 0,
          carried: true
        })

        :ok

      %{carried: true} ->
        :ok

      _placed ->
        {:error, "property is already placed"}
    end
  end

  defp purchase_rows(owner, asset, base, count) do
    Enum.map(0..(count - 1), fn offset ->
      %{
        owner: owner,
        source_index: base + offset,
        asset: asset,
        x: 0,
        y: 0,
        carried: true,
        stored: false,
        sold: false
      }
    end)
  end

  defp next_index(owner) do
    query =
      from(p in FarmProp,
        where: p.owner == ^owner and p.source_index >= ^@purchased_base,
        select: max(p.source_index)
      )

    (Repo.one(query) || @purchased_base - 1) + 1
  end

  defp carried_rows(owner, asset, count) do
    Repo.all(
      from(p in FarmProp,
        where: p.owner == ^owner and p.asset == ^asset and p.carried == true,
        order_by: p.source_index,
        limit: ^count
      )
    )
  end
end
