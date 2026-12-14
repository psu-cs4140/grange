defmodule Grange.PotionsTest do
  @moduledoc false
  use ExUnit.Case, async: false

  import Grange.FarmFixtures

  alias Grange.{
    Accounts,
    Barn,
    FarmStore,
    HarvestLuck,
    Inventory,
    PlayerEffects,
    Potions,
    Repo,
    User
  }

  setup do
    FarmStore.reset()
    Accounts.reset()
    :ok
  end

  defp user(username \\ "Alice") do
    {:ok, _user} =
      Accounts.register(%{
        "username" => username,
        "email" => "#{username}@example.test",
        "password" => "harvest-please"
      })

    FarmStore.ensure(username)
  end

  defp plant(owner) do
    assert {:ok, _} = FarmStore.action(owner, %{"kind" => "till", "x" => 8, "y" => 6})

    assert {:ok, _} =
             FarmStore.action(owner, %{"kind" => "plant", "x" => 8, "y" => 6, "crop" => "tomato"})

    assert {:ok, _} = FarmStore.action(owner, %{"kind" => "water", "x" => 8, "y" => 6})
  end

  test "a luck potion adds permanent luck and is consumed" do
    user()
    Barn.add("Alice", "luck_potion", 1)

    assert {:ok, result} = Potions.use("Alice", "luck_potion")
    assert result.effects.luck == 1
    assert Barn.map("Alice")["luck_potion"] == 0
  end

  test "a speed potion stacks to +20% and then refuses without spending" do
    user()
    Barn.add("Alice", "speed_potion", 5)

    for _ <- 1..4 do
      assert {:ok, result} = Potions.use("Alice", "speed_potion")
      assert result.effects.speed_percent == result.effects.speed * 5
    end

    assert PlayerEffects.view("Alice").speed_percent == 20
    assert {:error, "speed is already maxed"} = Potions.use("Alice", "speed_potion")
    assert Barn.map("Alice")["speed_potion"] == 1
  end

  test "a growth potion ripens every growing crop at once" do
    user()
    plant("Alice")
    Barn.add("Alice", "growth_potion", 1)

    assert {:ok, result} = Potions.use("Alice", "growth_potion")
    assert result.grown == 1
    assert Barn.map("Alice")["growth_potion"] == 0
    assert tile_at("Alice", 8, 6).state == :ready
  end

  test "a growth potion with nothing growing is not consumed" do
    user()
    Barn.add("Alice", "growth_potion", 1)

    assert {:error, "no growing crops to ripen"} = Potions.use("Alice", "growth_potion")
    assert Barn.map("Alice")["growth_potion"] == 1
  end

  test "a capital gain potion credits 10,000 to the owner" do
    user()
    Barn.add("Alice", "capital_gain_potion", 1)
    before = Repo.get_by!(User, username: "Alice").balance

    assert {:ok, result} = Potions.use("Alice", "capital_gain_potion")
    assert result.balance == before + 10_000
    assert Repo.get_by!(User, username: "Alice").balance == before + 10_000
  end

  test "missing and unknown potions fail without a charge" do
    user()
    assert {:error, "you don't have that potion"} = Potions.use("Alice", "luck_potion")
    assert {:error, "unknown potion"} = Potions.use("Alice", "not_a_potion")
  end

  test "harvest luck adds an extra crop and a rare seed at high luck" do
    user()
    assert {:ok, _} = PlayerEffects.add_luck("Alice", 10)

    reward = HarvestLuck.apply("Alice", "wheat", fn -> 0.0 end)
    assert reward.extra == 1
    assert reward.rare_seed == "midas-wheat-seed"
    assert Barn.map("Alice")["wheat"] == 1
    assert Inventory.seeds("Alice")["midas-wheat-seed"] == 1
  end

  test "harvest luck is capped and silent at zero luck" do
    assert HarvestLuck.extra_chance(0) == 0.0
    assert HarvestLuck.rare_seed_chance(0) == 0.0
    assert HarvestLuck.extra_chance(99) == 0.6
    assert HarvestLuck.rare_seed_chance(99) == 0.3

    result = HarvestLuck.roll("wheat", 0, fn -> 0.0 end)
    assert result.extra == 0
    assert result.rare_seed == nil
  end
end
