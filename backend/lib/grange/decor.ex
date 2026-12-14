defmodule Grange.Decor do
  @moduledoc """
  The decoration market: buying and selling movable farm decorations.

  Decorations are carried as `farm_props` rows (see `Grange.FarmProps`), so a
  purchase inserts new carried rows and a sale marks carried rows sold. The
  server owns the prices and the balance; the browser only renders the
  catalogue.
  """

  alias Grange.{FarmProps, FarmStore, Repo, User}

  # Buy prices in Grangecoin. Sell prices are half the buy price.
  @prices %{
    "well" => 150,
    "bench" => 40,
    "sign" => 30,
    "barrel" => 35,
    "crate" => 30,
    "oak-tree" => 80,
    "pine-tree" => 75,
    "apple-tree" => 90,
    "daisies" => 15,
    "marigolds" => 15,
    "blue-flowers" => 20
  }

  @doc "Buy price in Grangecoin for a decoration id, or nil when it is not sold."
  @spec price(String.t()) :: pos_integer() | nil
  def price(asset), do: Map.get(@prices, asset)

  @doc "Sell price in Grangecoin for a decoration id, or nil when it is not sold."
  @spec sell_price(String.t()) :: pos_integer() | nil
  def sell_price(asset) do
    case price(asset) do
      nil -> nil
      buy -> div(buy, 2)
    end
  end

  @doc "The whole catalogue as `%{asset => %{buy: price, sell: sell_price}}`."
  @spec catalog() :: map()
  def catalog,
    do: Map.new(@prices, fn {asset, buy} -> {asset, %{buy: buy, sell: div(buy, 2)}} end)

  @doc "Buys `quantity` of `asset`, debiting the balance and carrying the props."
  @spec buy(User.t(), String.t(), integer()) :: {:ok, map()} | {:error, String.t()}
  def buy(%User{} = user, asset, quantity) when is_integer(quantity) and quantity > 0 do
    case price(asset) do
      nil -> {:error, "unknown item"}
      unit -> run_purchase(user, asset, quantity, unit)
    end
  end

  def buy(_user, _asset, _quantity), do: {:error, "invalid purchase"}

  @doc "Sells `quantity` of `asset` from inventory, crediting the balance."
  @spec sell(User.t(), String.t(), integer()) :: {:ok, map()} | {:error, String.t()}
  def sell(%User{} = user, asset, quantity) when is_integer(quantity) and quantity > 0 do
    case sell_price(asset) do
      nil -> {:error, "unknown item"}
      unit -> run_sale(user, asset, quantity, unit)
    end
  end

  def sell(_user, _asset, _quantity), do: {:error, "invalid sale"}

  defp run_purchase(user, asset, quantity, unit) do
    case Repo.transaction(fn -> buy_txn(user.id, user.username, asset, quantity, unit) end) do
      {:ok, result} -> refresh_and_ok(user.username, result)
      {:error, :insufficient_funds} -> {:error, "insufficient funds"}
      {:error, _reason} -> {:error, "purchase failed"}
    end
  end

  defp run_sale(user, asset, quantity, unit) do
    case Repo.transaction(fn -> sell_txn(user.id, user.username, asset, quantity, unit) end) do
      {:ok, result} -> refresh_and_ok(user.username, result)
      {:error, reason} when is_binary(reason) -> {:error, reason}
      {:error, _reason} -> {:error, "sale failed"}
    end
  end

  defp refresh_and_ok(owner, result) do
    FarmStore.refresh(owner)
    {:ok, result}
  end

  defp buy_txn(user_id, owner, asset, quantity, unit) do
    user = Repo.get!(User, user_id)
    cost = unit * quantity

    if user.balance < cost do
      Repo.rollback(:insufficient_funds)
    end

    balance = user.balance - cost
    user |> Ecto.Changeset.change(balance: balance) |> Repo.update!()
    FarmProps.purchase(owner, asset, quantity)

    result(owner, asset, balance)
  end

  defp sell_txn(user_id, owner, asset, quantity, unit) do
    user = Repo.get!(User, user_id)

    case FarmProps.remove(owner, asset, quantity) do
      :ok -> :ok
      {:error, reason} -> Repo.rollback(reason)
    end

    balance = user.balance + unit * quantity
    user |> Ecto.Changeset.change(balance: balance) |> Repo.update!()

    result(owner, asset, balance)
  end

  defp result(owner, asset, balance) do
    inventory = FarmProps.inventory(owner)
    %{balance: balance, prop_inventory: inventory, count: Map.get(inventory, asset, 0)}
  end
end
