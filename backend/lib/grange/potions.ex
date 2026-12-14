defmodule Grange.Potions do
  @moduledoc """
  Consumable brewery potions and their owner-only effects.

  A potion is consumed from the owner's barn in the same transaction that
  applies it, so a rejected effect never spends the item. Luck and speed are
  permanent account bonuses, growth ripens every planted crop on the owner's
  farm at once, and capital credits the owner's wallet.

  Mirrors `shared/potions.ts`; keep the ids, caps, and gains in sync.
  """

  import Ecto.Query

  alias Grange.{Barn, PlayerEffects, Repo, Tile, User}

  @items ~w(luck_potion growth_potion speed_potion capital_gain_potion)
  @capital_gain 10_000

  @doc "Every potion item id the brewery can produce."
  @spec items() :: [String.t()]
  def items, do: @items

  @doc "True when `item` is a potion this module understands."
  @spec potion?(term()) :: boolean()
  def potion?(item), do: item in @items

  @doc """
  Consumes one potion from `owner`'s barn and applies its effect.

  Returns the refreshed effects, and any `grown` tile count or new `balance`
  the effect produced.
  """
  @spec use(String.t(), String.t()) :: {:ok, map()} | {:error, String.t()}
  def use(owner, item) when item in @items do
    case Repo.transaction(fn -> run(owner, item) end) do
      {:ok, result} -> {:ok, result}
      {:error, reason} when is_binary(reason) -> {:error, reason}
      {:error, _reason} -> {:error, "could not use potion"}
    end
  end

  def use(_owner, _item), do: {:error, "unknown potion"}

  defp run(owner, item) do
    ensure_held!(owner, item)

    case item do
      "luck_potion" -> apply_luck(owner, item)
      "speed_potion" -> apply_speed(owner, item)
      "growth_potion" -> apply_growth(owner, item)
      "capital_gain_potion" -> apply_capital(owner, item)
    end
  end

  defp ensure_held!(owner, item) do
    if Map.get(Barn.map(owner), item, 0) < 1 do
      Repo.rollback("you don't have that potion")
    end
  end

  defp apply_luck(owner, item) do
    {:ok, effects} = PlayerEffects.add_luck(owner, 1)
    spend!(owner, item)
    %{effects: effects, barn: Barn.map(owner)}
  end

  defp apply_speed(owner, item) do
    case PlayerEffects.add_speed(owner, 1) do
      {:ok, effects} ->
        spend!(owner, item)
        %{effects: effects, barn: Barn.map(owner)}

      {:error, reason} ->
        Repo.rollback(reason)
    end
  end

  defp apply_growth(owner, item) do
    ready = grow_tiles(owner)

    if ready == 0 do
      Repo.rollback("no growing crops to ripen")
    else
      spend!(owner, item)
      %{effects: PlayerEffects.view(owner), barn: Barn.map(owner), grown: ready}
    end
  end

  defp apply_capital(owner, item) do
    case Repo.get_by(User, username: owner) do
      nil ->
        Repo.rollback("account not found")

      user ->
        updated =
          user
          |> Ecto.Changeset.change(balance: user.balance + @capital_gain)
          |> Repo.update!()

        spend!(owner, item)

        %{
          effects: PlayerEffects.view(owner),
          barn: Barn.map(owner),
          balance: updated.balance
        }
    end
  end

  defp spend!(owner, item) do
    case Barn.remove(owner, item, 1) do
      :ok -> :ok
      {:error, reason} -> Repo.rollback(reason)
    end
  end

  defp grow_tiles(owner) do
    now = System.system_time(:millisecond)

    from(t in Tile, where: t.owner == ^owner and t.state in [:planted, :watered])
    |> Repo.all()
    |> Enum.count(fn tile ->
      tile
      |> Ecto.Changeset.change(state: :ready, ready_at: now, tilled_at: nil)
      |> Repo.update!()

      true
    end)
  end
end
