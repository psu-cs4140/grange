defmodule Grange.FarmProps do
  @moduledoc """
  Persists movable starter props without duplicating their initial rows.

  A prop row is placed (`carried`, `stored`, and `sold` all false), carried in
  the owner's inventory (`carried` true), stored in the barn (`stored` true), or
  sold back to the market (`sold` true). Carried rows are the `prop_inventory`
  counts; stored rows are mirrored by the barn's `farms.storage` map; and
  stored and sold rows both shadow the default starter layout so a stored or
  sold prop never reappears where it started.
  """
  import Ecto.Query
  alias Grange.{FarmProp, FarmRecord, Land, Repo}

  # Stable source indices match the starter prop list in src/world/mapData.ts.
  # The train (12) is intentionally excluded: it anchors market travel.
  @assets %{
    0 => {"farmhouse", 250},
    1 => {"barn", 270},
    2 => {"well", 96},
    3 => {"bench", 96},
    4 => {"sign", 54},
    5 => {"barrel", 54},
    6 => {"crate", 58},
    7 => {"oak-tree", 132},
    8 => {"pine-tree", 122},
    9 => {"apple-tree", 128},
    10 => {"oak-tree", 130},
    11 => {"pine-tree", 120},
    13 => {"daisies", 52},
    14 => {"marigolds", 52},
    15 => {"blue-flowers", 50},
    16 => {"daisies", 50}
  }

  # Properties bought from the realtor or the decoration market, with their
  # display widths. The brewery keeps a fixed source index so the realtor grants
  # exactly one; decorations get a fresh index in `@purchased_base` each time
  # they are bought or pulled back out of the barn.
  @purchasable_widths %{
    "brewery" => 250,
    "well" => 96,
    "bench" => 96,
    "sign" => 54,
    "barrel" => 54,
    "crate" => 58,
    "oak-tree" => 132,
    "pine-tree" => 122,
    "apple-tree" => 128,
    "daisies" => 52,
    "marigolds" => 52,
    "blue-flowers" => 50
  }

  # Decorations are traded at the market and stored in the barn, unlike the
  # core buildings which stay put. Keep this list in sync with Grange.Decor and
  # Grange.BarnLedger.@decor_items.
  @decor_assets ~w(well bench sign barrel crate oak-tree pine-tree apple-tree
                   daisies marigolds blue-flowers)

  @brewery_index 100

  # Dynamic decoration source indices start here, clear of the fixed starter
  # props (0-16) and the brewery (100).
  @purchased_base 1000

  def asset(index), do: @assets[index]

  @doc "The decoration ids that may be bought, sold, and stored."
  @spec decor_assets() :: [String.t()]
  def decor_assets, do: @decor_assets

  @doc "True when a prop action must stay with the farm owner."
  @spec owner_only?(map()) :: boolean()
  def owner_only?(action) when is_map(action) do
    fetch(action, "asset") == "brewery" or fetch(action, "index") == @brewery_index
  end

  def owner_only?(_action), do: false

  @doc "Gives the owner a purchased placeable item, carried in their inventory."
  @spec grant(String.t(), String.t()) :: :ok | {:error, String.t()}
  def grant(owner, "brewery"), do: grant_index(owner, @brewery_index, "brewery")

  def grant(owner, asset) do
    case Map.fetch(@purchasable_widths, asset) do
      {:ok, _width} -> purchase(owner, asset, 1)
      :error -> {:error, "unknown property"}
    end
  end

  @doc "Adds `count` newly bought carried copies of `asset` to the owner."
  @spec purchase(String.t(), String.t(), pos_integer()) :: :ok
  def purchase(owner, asset, count) when is_integer(count) and count > 0 do
    base = next_index(owner)
    changes = purchase_rows(owner, asset, base, count)
    Repo.insert_all(FarmProp, changes, returning: false)
    :ok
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

  defp carried_rows(owner, asset, count) do
    Repo.all(
      from(p in FarmProp,
        where: p.owner == ^owner and p.asset == ^asset and p.carried == true,
        order_by: p.source_index,
        limit: ^count
      )
    )
  end

  defp grant_index(owner, index, asset) do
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

  def overrides(owner) do
    Repo.all(from(p in FarmProp, where: p.owner == ^owner, order_by: p.source_index))
    |> Enum.map(
      &%{
        index: &1.source_index,
        asset: &1.asset,
        x: &1.x,
        y: &1.y,
        carried: &1.carried,
        stored: &1.stored,
        sold: &1.sold
      }
    )
  end

  def inventory(owner) do
    Repo.all(from(p in FarmProp, where: p.owner == ^owner and p.carried == true, select: p.asset))
    |> Enum.frequencies()
  end

  def dig(owner, index) when is_integer(index) do
    case @assets[index] do
      nil -> dig_purchased(owner, index)
      {asset, _width} -> dig_known(owner, index, asset)
    end
  end

  def dig(_owner, _index), do: {:error, "invalid object"}

  defp dig_purchased(owner, index) do
    case Repo.one(from(p in FarmProp, where: p.owner == ^owner and p.source_index == ^index)) do
      nil ->
        {:error, "that object cannot be dug up"}

      %{carried: true} ->
        {:error, "object is already in inventory"}

      %{stored: true} ->
        {:error, "that object is in the barn"}

      %{sold: true} ->
        {:error, "that object is gone"}

      prop ->
        prop |> Ecto.Changeset.change(carried: true) |> Repo.update!()
        :ok
    end
  end

  def place(owner, asset, x, y) when is_binary(asset) and is_integer(x) and is_integer(y) do
    with {:ok, width} <- place_width(asset),
         true <- valid_spot?(owner, x, y, width) do
      case carried_prop(owner, asset) do
        nil ->
          {:error, "object is not in inventory"}

        prop ->
          prop
          |> Ecto.Changeset.change(x: x, y: y, carried: false, stored: false, sold: false)
          |> Repo.update!()

          :ok
      end
    else
      _ -> {:error, "invalid placement"}
    end
  end

  def place(_owner, _asset, _x, _y), do: {:error, "invalid placement"}

  defp dig_known(owner, index, asset) do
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
        {:error, "object is already in inventory"}

      %{stored: true} ->
        {:error, "that object is in the barn"}

      %{sold: true} ->
        {:error, "that object is gone"}

      prop ->
        prop |> Ecto.Changeset.change(carried: true) |> Repo.update!()
        :ok
    end
  end

  defp carried_prop(owner, asset) do
    Repo.one(
      from(p in FarmProp,
        where:
          p.owner == ^owner and p.asset == ^asset and
            p.carried == true,
        order_by: p.source_index,
        limit: 1
      )
    )
  end

  defp place_width(asset) do
    case Enum.find(@assets, fn {_index, {name, _width}} -> name == asset end) do
      nil -> Map.fetch(@purchasable_widths, asset)
      {_index, {_name, width}} -> {:ok, width}
    end
  end

  defp valid_spot?(owner, x, y, width) do
    %{land_level: level} = Repo.get!(FarmRecord, owner)
    b = Land.bounds(level)

    rem(x, 2) == 0 and rem(y, 2) == 0 and
      x - div(width, 2) >= b.min_x * 64 and x + div(width, 2) <= (b.max_x + 1) * 64 and
      y >= b.min_y * 64 and y <= 704
  end

  @doc "Runs a dig/place prop action inside a transaction."
  @spec action(String.t(), map()) :: {:ok, :ok} | {:error, String.t()}
  def action(owner, action) when is_map(action) do
    case Repo.transaction(fn -> run_action(owner, action) end) do
      {:ok, :ok} -> {:ok, :ok}
      {:ok, {:error, reason}} -> {:error, reason}
      {:error, _reason} -> {:error, "could not update object"}
    end
  end

  def action(_owner, _action), do: {:error, "invalid prop action"}

  defp run_action(owner, action) do
    case fetch(action, "kind") do
      "dig" ->
        dig(owner, to_integer(fetch(action, "index")))

      "place" ->
        place(
          owner,
          fetch(action, "asset"),
          to_integer(fetch(action, "x")),
          to_integer(fetch(action, "y"))
        )

      _ ->
        {:error, "invalid prop action"}
    end
  end

  defp fetch(map, key), do: Map.get(map, key) || Map.get(map, String.to_atom(key))
  defp to_integer(value) when is_integer(value), do: value
  defp to_integer(_value), do: nil
end
