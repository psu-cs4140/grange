defmodule Grange.Repo.Migrations.AddPlayerEffects do
  @moduledoc "Adds the per-account potion bonuses (luck and speed stacks)."

  use Ecto.Migration

  def change do
    create table(:player_effects) do
      add(:owner, references(:farms, column: :owner, type: :string, on_delete: :delete_all),
        null: false,
        primary_key: true
      )

      add(:luck, :integer, null: false, default: 0)
      add(:speed, :integer, null: false, default: 0)
      timestamps(type: :utc_datetime_usec, updated_at: false)
    end
  end
end
