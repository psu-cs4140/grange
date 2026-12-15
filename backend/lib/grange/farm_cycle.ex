defmodule Grange.FarmCycle do
  @moduledoc """
  Advances a single farm ahead by one full day-and-night cycle (`DayNight.cycle_ms/0`).

  Shifts crop, tilled-decay, and brewery timers backward by one cycle, applies
  any pending overnight catalysts, resolves trough consumption and animal
  runaway checks, runs a field tick, and broadcasts the updated farm.
  """

  import Ecto.Query

  alias Grange.{
    Brewery,
    DayNight,
    FarmBroadcast,
    FarmCatalysts,
    FarmTick,
    Repo,
    Tile,
    TroughCycle
  }

  @doc "Jumps `owner`'s farm ahead by one full day-and-night cycle."
  @spec advance(String.t(), integer()) :: :ok
  def advance(owner, now \\ System.system_time(:millisecond)) when is_binary(owner) do
    cycle_ms = DayNight.cycle_ms()

    shift_tiles(owner, cycle_ms)
    shift_breweries(owner, cycle_ms)

    catalyst_results = FarmCatalysts.apply_owner(owner)
    FarmBroadcast.catalysts(catalyst_results)

    trough_owners = TroughCycle.resolve_owner(owner, now)
    tick_owners = FarmTick.run(now)

    ([owner] ++ trough_owners ++ tick_owners)
    |> Enum.uniq()
    |> Enum.each(&FarmBroadcast.farm/1)

    FarmBroadcast.lobby()
    :ok
  end

  defp shift_tiles(owner, cycle_ms) do
    from(t in Tile, where: t.owner == ^owner and not is_nil(t.ready_at))
    |> Repo.update_all(inc: [ready_at: -cycle_ms])

    from(t in Tile, where: t.owner == ^owner and not is_nil(t.tilled_at))
    |> Repo.update_all(inc: [tilled_at: -cycle_ms])
  end

  defp shift_breweries(owner, cycle_ms) do
    from(b in Brewery,
      where: b.owner == ^owner and b.status == "brewing" and not is_nil(b.ready_at)
    )
    |> Repo.update_all(inc: [ready_at: -cycle_ms])
  end
end
