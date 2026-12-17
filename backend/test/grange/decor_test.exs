defmodule Grange.DecorTest do
  @moduledoc false
  use ExUnit.Case, async: false

  alias Grange.{Accounts, BarnLedger, BarnStorage, Decor, FarmProps, FarmStore, Repo, User}

  setup do
    FarmStore.reset()
    Accounts.reset()
    :ok
  end

  defp user(username, balance) do
    {:ok, user} =
      Accounts.register(%{
        "username" => username,
        "email" => "#{username}@example.test",
        "password" => "harvest-please"
      })

    Repo.get!(User, user.id)
    |> Ecto.Changeset.change(balance: balance)
    |> Repo.update!()

    FarmStore.ensure(username)
    %{user | balance: balance}
  end

  test "the catalogue matches the tradable and storable decoration ids" do
    catalog = Decor.catalog() |> Map.keys() |> Enum.sort()
    assert catalog == Enum.sort(FarmProps.decor_assets())

    for asset <- FarmProps.decor_assets() do
      assert BarnLedger.storable?(asset), "expected #{asset} to be storable"
    end

    refute BarnLedger.storable?("farmhouse")
    refute BarnLedger.storable?("barn")
    refute BarnLedger.storable?("brewery")
  end

  test "buying a decoration debits the wallet and carries it" do
    user = user("Buyer", 100)

    assert {:ok, result} = Decor.buy(user, "daisies", 2)
    assert result.balance == 70
    assert result.count == 2
    assert result.prop_inventory["daisies"] == 2
    assert FarmStore.view("Buyer").prop_inventory == %{"daisies" => 2, "greenhouse" => 1}
  end

  test "buying without funds is rejected without a write" do
    user = user("Broke", 10)
    assert {:error, "insufficient funds"} = Decor.buy(user, "well", 1)
    assert FarmStore.view("Broke").prop_inventory == %{"greenhouse" => 1}
  end

  test "selling a carried decoration credits the wallet and clears it" do
    user = user("Seller", 100)
    {:ok, _} = Decor.buy(user, "bench", 1)

    assert {:ok, result} = Decor.sell(user, "bench", 1)
    assert result.balance == 80
    assert result.count == 0
    assert FarmStore.view("Seller").prop_inventory == %{"greenhouse" => 1}
  end

  test "selling more than is carried is rejected" do
    user = user("Empty", 100)
    assert {:error, "not enough bench"} = Decor.sell(user, "bench", 1)
  end

  test "unknown items are rejected" do
    user = user("Nope", 100)
    assert {:error, "unknown item"} = Decor.buy(user, "farmhouse", 1)
    assert {:error, "unknown item"} = Decor.sell(user, "tractor", 1)
  end

  test "a bought decoration stores in the barn and returns on withdrawal" do
    user = user("Storer", 100)
    {:ok, _} = Decor.buy(user, "daisies", 1)

    assert {:ok, :ok} =
             BarnStorage.action("Storer", %{
               "kind" => "deposit",
               "item" => "daisies",
               "count" => 1
             })

    stored = FarmStore.view("Storer")
    assert stored.storage == %{"daisies" => 1}
    assert stored.prop_inventory == %{"greenhouse" => 1}

    assert {:ok, :ok} =
             BarnStorage.action("Storer", %{
               "kind" => "withdraw",
               "item" => "daisies",
               "count" => 1
             })

    back = FarmStore.view("Storer")
    assert back.storage == %{}
    assert back.prop_inventory == %{"daisies" => 1, "greenhouse" => 1}
  end

  test "a dug starter decoration shadows its default spot while stored" do
    FarmStore.ensure("Digger")

    assert {:ok, view} = FarmStore.prop_action("Digger", %{"kind" => "dig", "index" => 3})
    assert view.prop_inventory == %{"bench" => 1, "greenhouse" => 1}

    assert {:ok, :ok} =
             BarnStorage.action("Digger", %{"kind" => "deposit", "item" => "bench", "count" => 1})

    stored = FarmStore.view("Digger")
    assert stored.prop_inventory == %{"greenhouse" => 1}
    assert stored.storage == %{"bench" => 1}
    assert Enum.find(stored.prop_overrides, &(&1.asset == "bench")).stored

    assert {:ok, :ok} =
             BarnStorage.action("Digger", %{"kind" => "withdraw", "item" => "bench", "count" => 1})

    back = FarmStore.view("Digger")
    assert back.prop_inventory == %{"bench" => 1, "greenhouse" => 1}
    assert Enum.find(back.prop_overrides, &(&1.asset == "bench")).carried
  end

  test "core buildings are still refused by the barn" do
    FarmStore.ensure("Keeper")

    assert {:error, "buildings stay on the farm"} =
             BarnStorage.action("Keeper", %{"kind" => "deposit", "item" => "barn", "count" => 1})

    assert {:error, "buildings stay on the farm"} =
             BarnStorage.action("Keeper", %{
               "kind" => "deposit",
               "item" => "brewery",
               "count" => 1
             })
  end
end
