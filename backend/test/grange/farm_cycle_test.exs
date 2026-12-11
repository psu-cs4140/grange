defmodule Grange.FarmCycleTest do
  @moduledoc false
  use ExUnit.Case, async: false

  import Grange.FarmFixtures

  alias Grange.{FarmAnimals, FarmCycle, FarmRecord, FarmStore, Inventory, PlayerItems, Repo}

  setup do
    reset_farm_state()
    :ok
  end

  test "advance ripens watered crops, decays untended tilled ground, and applies catalysts for owner only" do
    full_farm("Alice")
    full_farm("Bob")
    Inventory.add("Alice", "wheat-seed", 1)
    Inventory.add("Bob", "wheat-seed", 1)
    PlayerItems.add("Alice", "gilded-dust", 1)

    FarmStore.action("Alice", %{"kind" => "till", "x" => 1, "y" => 1})
    FarmStore.action("Alice", %{"kind" => "plant", "x" => 1, "y" => 1, "crop" => "wheat"})
    FarmStore.action("Alice", %{"kind" => "water", "x" => 1, "y" => 1})
    FarmStore.action("Alice", %{"kind" => "till", "x" => 2, "y" => 2})
    assert {:ok, _pending} = FarmStore.use_catalyst("Alice", "gilded-dust")

    FarmStore.action("Bob", %{"kind" => "till", "x" => 1, "y" => 1})
    FarmStore.action("Bob", %{"kind" => "plant", "x" => 1, "y" => 1, "crop" => "wheat"})
    FarmStore.action("Bob", %{"kind" => "water", "x" => 1, "y" => 1})

    assert :ok = FarmCycle.advance("Alice")

    assert %{state: :ready, crop: "midas_wheat"} = tile_at("Alice", 1, 1)
    assert tile_at("Alice", 2, 2) == nil
    assert %{state: :watered, crop: "wheat"} = tile_at("Bob", 1, 1)
  end

  test "advance makes an unfed animal run away after one full cycle" do
    full_farm("Alice")

    Repo.get!(FarmRecord, "Alice")
    |> Ecto.Changeset.change(animals: %{"pig" => 1})
    |> Repo.update!()

    assert :ok = FarmAnimals.place("Alice", "pig", 2, 2)
    assert length(FarmStore.view("Alice").placed_animals) == 1

    assert :ok = FarmCycle.advance("Alice")

    view = FarmStore.view("Alice")
    assert view.placed_animals == []
    assert view.runaway_notice["count"] == 1
    assert view.runaway_notice["species"] == ["pig"]
  end
end
