defmodule Grange.FarmTrough do
  @moduledoc "A placed feeding or water trough on a farm."
  use Ecto.Schema

  schema "farm_troughs" do
    field(:owner, :string)
    field(:kind, :string)
    field(:x, :integer)
    field(:y, :integer)
    field(:stock, :integer, default: 0)
    field(:empty_buckets, :integer, default: 0)
    field(:next_cycle_at, :integer)
    timestamps(type: :utc_datetime_usec)
  end
end
