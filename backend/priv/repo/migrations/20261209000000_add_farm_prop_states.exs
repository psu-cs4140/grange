defmodule Grange.Repo.Migrations.AddFarmPropStates do
  @moduledoc false

  use Ecto.Migration

  # Props gain two extra states beyond placed/carried: `stored` while they sit
  # in the barn's storage container, and `sold` once a decoration has been sold
  # back. Both shadow the default starter layout, which is rendered whenever a
  # prop has no `farm_props` row.
  def change do
    alter table(:farm_props) do
      add(:stored, :boolean, null: false, default: false)
      add(:sold, :boolean, null: false, default: false)
    end
  end
end
