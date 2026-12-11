defmodule Grange.PlayerEffects do
  @moduledoc """
  Reads and updates the permanent potion bonuses for one account.

  Effects are stored per farm owner, so only the owner's own farm and actions
  benefit. The client mirrors `view/1` in its effects store and applies the
  speed percentage to walking.
  """

  alias Grange.{PlayerEffect, Repo}

  @speed_per_stack 5
  @speed_max_stacks 4

  @doc "Speed stacks cap; mirrored in `shared/potions.ts`."
  @spec speed_max_stacks() :: pos_integer()
  def speed_max_stacks, do: @speed_max_stacks

  @doc "The public effect map for `owner`, with zeroes when they have none."
  @spec view(String.t()) :: map()
  def view(owner) do
    row = Repo.get(PlayerEffect, owner)
    luck = if row, do: row.luck, else: 0
    speed = if row, do: row.speed, else: 0

    %{luck: luck, speed: speed, speed_percent: speed * @speed_per_stack}
  end

  @doc "Adds Luck Potion points to the owner's account."
  @spec add_luck(String.t(), integer()) :: {:ok, map()}
  def add_luck(owner, amount \\ 1) when is_integer(amount) and amount > 0 do
    put_effects(owner, %{luck: view(owner).luck + amount})
  end

  @doc "Adds Speed Potion stacks, refusing to pass the +20% cap."
  @spec add_speed(String.t(), integer()) :: {:ok, map()} | {:error, String.t()}
  def add_speed(owner, amount \\ 1) when is_integer(amount) and amount > 0 do
    current = view(owner).speed

    if current + amount > @speed_max_stacks do
      {:error, "speed is already maxed"}
    else
      put_effects(owner, %{speed: current + amount})
    end
  end

  @doc "Deletes every stored effect. Used by test setup."
  @spec reset() :: :ok
  def reset do
    Repo.delete_all(PlayerEffect)
    :ok
  end

  defp put_effects(owner, attrs) do
    row = Repo.get(PlayerEffect, owner) || %PlayerEffect{owner: owner}

    row
    |> PlayerEffect.changeset(attrs)
    |> Repo.insert_or_update!()

    {:ok, view(owner)}
  end
end
