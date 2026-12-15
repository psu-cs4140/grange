defmodule Grange.Repo.Migrations.AddFarmTroughs do
  @moduledoc "Adds feeding and water troughs, animal trough links, and runaway notices."
  use Ecto.Migration

  def change do
    alter table(:farms) do
      add(:feeding_trough_count, :integer, null: false, default: 0)
      add(:water_trough_count, :integer, null: false, default: 0)
      add(:runaway_notice, :map)
    end

    create table(:farm_troughs) do
      add(:owner, references(:farms, column: :owner, type: :string, on_delete: :delete_all),
        null: false
      )

      add(:kind, :string, null: false)
      add(:x, :integer, null: false)
      add(:y, :integer, null: false)
      add(:stock, :integer, null: false, default: 0)
      add(:empty_buckets, :integer, null: false, default: 0)
      add(:next_cycle_at, :integer)
      timestamps(type: :utc_datetime_usec)
    end

    create(unique_index(:farm_troughs, [:owner, :x, :y]))

    alter table(:farm_animals) do
      add(:feeding_trough_id, :integer)
      add(:water_trough_id, :integer)
      add(:unfed_since, :integer)
    end
  end
end
