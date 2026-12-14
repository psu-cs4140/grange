defmodule Grange.Repo.Migrations.AddHorseToFarms do
  @moduledoc false

  use Ecto.Migration

  # Null means the farm has no horse of its own yet; the storyline hands over
  # the first one. The starter herd still grazes farms that have not unlocked
  # their own horse, so a fresh account can always reach the marketplace.
  def change do
    alter table(:farms) do
      add(:horse, :string, null: true)
    end
  end
end
