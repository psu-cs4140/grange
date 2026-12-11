defmodule Grange.FarmTroughsTest do
  @moduledoc false
  use ExUnit.Case, async: false

  import Grange.FarmFixtures

  alias Grange.{
    Accounts,
    DayNight,
    FarmAnimals,
    FarmRecord,
    FarmStore,
    FarmTrough,
    FarmTroughs,
    Hardware,
    PlayerItems,
    Repo,
    TroughCycle
  }

  setup do
    reset_farm_state()
    Repo.delete_all(Grange.User)
    :ok
  end

  defp setup_owner(name) do
    {:ok, user} =
      Accounts.register(%{username: name, email: "#{name}@example.com", password: "password123"})

    full_farm(name)
    user |> Ecto.Changeset.change(balance: 1_000) |> Repo.update!()
  end

  test "buying troughs, empty buckets, and animal feed, and filling bucket" do
    user = setup_owner("Alice")
    assert {:ok, %{count: 1}} = Hardware.buy(user, "feeding-trough", 1)
    assert {:ok, %{count: 1}} = Hardware.buy(user, "water-trough", 1)
    assert {:ok, %{count: 2}} = Hardware.buy(user, "empty-bucket", 2)
    assert {:ok, %{count: 3}} = Hardware.buy(user, "animal-feed", 3)

    assert :ok = PlayerItems.fill_bucket("Alice")

    assert PlayerItems.map("Alice") == %{
             "empty-bucket" => 1,
             "water-bucket" => 1,
             "animal-feed" => 3
           }
  end

  test "troughs connect up to 3 animals each, consume stock after a cycle, and return empty buckets" do
    user = setup_owner("Alice")
    Hardware.buy(user, "feeding-trough", 1)
    Hardware.buy(user, "water-trough", 1)
    Hardware.buy(user, "empty-bucket", 2)
    Hardware.buy(user, "animal-feed", 2)
    PlayerItems.fill_bucket("Alice")
    PlayerItems.fill_bucket("Alice")

    Repo.get!(FarmRecord, "Alice")
    |> Ecto.Changeset.change(animals: %{"cow" => 4})
    |> Repo.update!()

    for x <- 1..4, do: assert(:ok = FarmAnimals.place("Alice", "cow", x, 1))
    assert :ok = FarmTroughs.place("Alice", "feeding", 6, 1)
    assert :ok = FarmTroughs.place("Alice", "water", 7, 1)

    [feed_trough, water_trough] = FarmTroughs.list("Alice")
    assert length(feed_trough.connected_animals) == 3
    assert length(water_trough.connected_animals) == 3

    assert :ok = FarmTroughs.add_stock("Alice", feed_trough.id, 2)
    assert :ok = FarmTroughs.add_stock("Alice", water_trough.id, 2)

    [ft] = Repo.all(FarmTrough) |> Enum.filter(&(&1.kind == "feeding"))
    assert TroughCycle.resolve_due(ft.next_cycle_at) == ["Alice"]

    [feed_after, water_after] = FarmTroughs.list("Alice")
    assert feed_after.stock == 1
    assert water_after.stock == 1
    assert water_after.empty_buckets == 1

    assert :ok = FarmTroughs.collect_empty_buckets("Alice", water_after.id)
    assert PlayerItems.map("Alice")["empty-bucket"] == 1
  end

  test "animals transfer from an empty trough to an unused stocked trough" do
    user = setup_owner("Alice")
    Hardware.buy(user, "feeding-trough", 2)
    Hardware.buy(user, "water-trough", 1)
    Hardware.buy(user, "animal-feed", 2)
    Hardware.buy(user, "empty-bucket", 1)
    PlayerItems.fill_bucket("Alice")

    Repo.get!(FarmRecord, "Alice")
    |> Ecto.Changeset.change(animals: %{"hen" => 2})
    |> Repo.update!()

    FarmAnimals.place("Alice", "hen", 1, 1)
    FarmAnimals.place("Alice", "hen", 2, 1)

    FarmTroughs.place("Alice", "feeding", 5, 1)
    FarmTroughs.place("Alice", "feeding", 6, 1)
    FarmTroughs.place("Alice", "water", 7, 1)

    [t1, t2, wt] = FarmTroughs.list("Alice")
    assert length(t1.connected_animals) == 2
    assert t2.connected_animals == []

    # Stock t1 with 1 feed and t2 with 1 feed, plus water
    assert :ok = FarmTroughs.add_stock("Alice", t1.id, 1)
    assert :ok = FarmTroughs.add_stock("Alice", t2.id, 1)
    assert :ok = FarmTroughs.add_stock("Alice", wt.id, 1)

    # Resolve t1's cycle: t1 becomes empty, animals should transfer to t2
    t1_row = Repo.get!(FarmTrough, t1.id)
    TroughCycle.resolve_due(t1_row.next_cycle_at)

    [t1_after, t2_after, _wt_after] = FarmTroughs.list("Alice")
    assert t1_after.stock == 0
    assert t1_after.connected_animals == []
    assert length(t2_after.connected_animals) == 2
  end

  test "unfed animals run away after a full day and night cycle and persist notice" do
    setup_owner("Alice")

    Repo.get!(FarmRecord, "Alice")
    |> Ecto.Changeset.change(animals: %{"pig" => 1})
    |> Repo.update!()

    FarmAnimals.place("Alice", "pig", 1, 1)
    [pig] = FarmAnimals.list("Alice")
    assert pig != nil

    # Simulate a full day/night cycle passing without food/water
    now = System.system_time(:millisecond) + DayNight.cycle_ms() + 1_000
    assert TroughCycle.resolve_due(now) == ["Alice"]
    assert FarmAnimals.list("Alice") == []

    view = FarmStore.view("Alice")
    assert view.runaway_notice["count"] == 1
    assert view.runaway_notice["species"] == ["pig"]

    assert :ok = TroughCycle.dismiss_notice("Alice")
    assert FarmStore.view("Alice").runaway_notice == nil
  end
end
