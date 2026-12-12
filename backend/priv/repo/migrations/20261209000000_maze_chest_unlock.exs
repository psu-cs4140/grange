defmodule Grange.Repo.Migrations.MazeChestUnlock do
  use Ecto.Migration

  def up do
    alter table(:users) do
      add(:maze_chest_claimed, :boolean, default: false, null: false)
    end

    # Remove the legacy starter fishing pole from existing accounts that have
    # not yet unlocked it from the corn maze chest.
    execute("DELETE FROM inventory_slots WHERE item = 'bamboo'")
    execute("DELETE FROM player_items WHERE item = 'bamboo'")
  end

  def down do
    alter table(:users) do
      remove(:maze_chest_claimed)
    end
  end
end
