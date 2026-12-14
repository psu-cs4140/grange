defmodule Grange.HarvestLuck do
  @moduledoc """
  Luck Potion bonuses on a harvest: a chance for extra produce and a chance to
  find the rare seed for the harvested crop family.

  Effects belong to the farm owner, so a visitor harvesting on an editable farm
  never borrows the visitor's luck, and never spends it on the owner's crops.
  The odds mirror `shared/potions.ts`.
  """

  alias Grange.{Barn, Inventory, PlayerEffects}

  @extra_per_luck 0.05
  @extra_cap 0.6
  @rare_per_luck 0.02
  @rare_cap 0.3

  @rare_seeds %{
    "wheat" => "midas-wheat-seed",
    "midas_wheat" => "midas-wheat-seed",
    "lettuce" => "frost-lettuce-seed",
    "frost_lettuce" => "frost-lettuce-seed",
    "tomato" => "sunburst-tomato-seed",
    "sunburst_tomato" => "sunburst-tomato-seed"
  }

  @doc "Chance of one extra produce at this luck."
  @spec extra_chance(number()) :: float()
  def extra_chance(luck), do: min(@extra_cap, max(0, luck) * @extra_per_luck)

  @doc "Chance of finding the crop family's rare seed at this luck."
  @spec rare_seed_chance(number()) :: float()
  def rare_seed_chance(luck), do: min(@rare_cap, max(0, luck) * @rare_per_luck)

  @doc "Rolls one harvest's luck rewards without touching the database."
  @spec roll(String.t(), number(), (-> float())) :: map()
  def roll(crop_id, luck, rng \\ fn -> :rand.uniform() end) do
    extra = if rng.() < extra_chance(luck), do: 1, else: 0
    rare = if rng.() < rare_seed_chance(luck), do: Map.get(@rare_seeds, crop_id), else: nil
    %{extra: extra, rare_seed: rare}
  end

  @doc "Applies lucky extras to the owner's barn and seed ledger."
  @spec apply(String.t(), String.t()) :: map()
  def apply(owner, crop_id, rng \\ fn -> :rand.uniform() end) do
    result = roll(crop_id, PlayerEffects.view(owner).luck, rng)

    if result.extra > 0, do: Barn.add(owner, crop_id, result.extra)
    if result.rare_seed, do: Inventory.add(owner, result.rare_seed, 1)

    result
  end
end
