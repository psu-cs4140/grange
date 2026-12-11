defmodule Grange.PlayerEffect do
  @moduledoc """
  One account's permanent potion bonuses.

  `luck` is the number of Luck Potions consumed; every point improves fishing,
  bonus harvests, and rare-seed finds. `speed` is the number of Speed Potion
  stacks (0..4), each worth +5% walking speed. Both only affect the owner.
  """

  use Ecto.Schema

  import Ecto.Changeset

  @primary_key {:owner, :string, autogenerate: false}
  schema "player_effects" do
    field(:luck, :integer, default: 0)
    field(:speed, :integer, default: 0)
    timestamps(type: :utc_datetime_usec, updated_at: false)
  end

  @type t :: %__MODULE__{
          owner: String.t(),
          luck: non_neg_integer(),
          speed: non_neg_integer()
        }

  @doc "Casts potion-effect attributes."
  @spec changeset(t() | Ecto.Changeset.t(), map()) :: Ecto.Changeset.t()
  def changeset(row, attrs) do
    cast(row, attrs, [:luck, :speed])
  end
end
