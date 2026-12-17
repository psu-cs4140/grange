defmodule GrangeWeb.DevController do
  @moduledoc """
  Test-only shortcuts for the browser suite.

  Every action is mounted only while `enable_test_routes` is on (development
  and test), exactly like `/api/reset`, so a production build cannot reach it.
  """

  use Phoenix.Controller, formats: [:json]

  alias Grange.{Accounts, Barn, Crops, FarmRecord, FarmStore, NpcQuest, PlayerItems, Repo}

  @session_key :user_token
  @supply_items ~w(fence gate)
  @extra_items ~w(bamboo)

  @doc "Funds the signed-in fixture account during a browser test run."
  def fund_wallet(conn, %{"amount" => amount}) when is_integer(amount) and amount in 1..100_000 do
    if System.get_env("GRANGE_E2E") == "1" do
      case Accounts.resolve_token(get_session(conn, @session_key)) do
        {:ok, user} ->
          {:ok, balance} = Accounts.apply_balance_delta(user.id, amount)
          json(conn, %{ok: true, balance: balance})

        :error ->
          unauthorized(conn)
      end
    else
      GrangeWeb.FallbackController.not_found(conn, %{})
    end
  end

  def fund_wallet(conn, _params) do
    conn |> put_status(:bad_request) |> json(%{ok: false, error: "invalid fixture amount"})
  end

  @doc """
  Seeds the signed-in player's farmhand quest and/or barn.

  Body: `{"stage": ..., "counters": {"tomatoes": 10}, "barn": {"tomato": 10}}`.
  Every field is optional; an omitted stage is derived from the counters.
  """
  def npc(conn, params) do
    case Accounts.resolve_token(get_session(conn, @session_key)) do
      {:ok, user} ->
        FarmStore.ensure(user.username)
        seed_npc(conn, user.username, params)

      :error ->
        unauthorized(conn)
    end
  end

  defp seed_npc(conn, owner, params) do
    with {:ok, _npc} <- NpcQuest.force(owner, params),
         :ok <- fill_barn(owner, Map.get(params, "barn")),
         {:ok, farm} <- FarmStore.refresh(owner) do
      npc = NpcQuest.status(owner)
      # The farm snapshot has no quest fields, so tell the room directly.
      GrangeWeb.Endpoint.broadcast("farm:" <> owner, "npcUpdate", %{npc: npc})
      json(conn, %{ok: true, npc: npc, barn: farm.barn})
    else
      {:error, reason} when is_binary(reason) ->
        conn |> put_status(:bad_request) |> json(%{ok: false, error: reason})
    end
  end

  @doc "Promotes the signed-in player to admin for e2e coverage."
  def promote(conn, _params) do
    case Accounts.resolve_token(get_session(conn, @session_key)) do
      {:ok, user} ->
        case Accounts.grant_admin(user.username) do
          {:ok, admin} ->
            json(conn, %{ok: true, user: admin})

          {:error, reason} ->
            conn |> put_status(:bad_request) |> json(%{ok: false, error: reason})
        end

      :error ->
        unauthorized(conn)
    end
  end

  @doc "Grants test items (catalysts, bamboo, or farm fence/gate supplies) to the signed-in player for e2e coverage."
  def item(conn, params) do
    case Accounts.resolve_token(get_session(conn, @session_key)) do
      {:ok, user} ->
        FarmStore.ensure(user.username)
        grant_item(conn, user.username, params)

      :error ->
        unauthorized(conn)
    end
  end

  defp grant_item(conn, owner, params) do
    item = Map.get(params, "item")
    count = Map.get(params, "count", 1)

    if valid_grant?(item, count) do
      grant_valid(conn, owner, item, count)
    else
      conn |> put_status(:bad_request) |> json(%{ok: false, error: "invalid item"})
    end
  end

  defp valid_grant?(item, count), do: valid_item?(item) and is_integer(count) and count > 0

  defp valid_item?(item) when item in @supply_items, do: true
  defp valid_item?(item) when item in @extra_items, do: true
  defp valid_item?(item) when is_binary(item), do: Crops.catalyst?(item)
  defp valid_item?(_item), do: false

  defp grant_valid(conn, owner, item, count) when item in @supply_items,
    do: grant_supply(conn, owner, item, count)

  defp grant_valid(conn, owner, item, count) do
    PlayerItems.add(owner, item, count)
    json(conn, %{ok: true, items: PlayerItems.map(owner)})
  end

  defp grant_supply(conn, owner, item, count) do
    farm = Repo.get!(FarmRecord, owner)

    updated =
      case item do
        "fence" -> Ecto.Changeset.change(farm, fence_count: farm.fence_count + count)
        "gate" -> Ecto.Changeset.change(farm, gate_count: farm.gate_count + count)
      end
      |> Repo.update!()

    {:ok, _farm} = FarmStore.refresh(owner)

    granted = if item == "fence", do: updated.fence_count, else: updated.gate_count
    json(conn, %{ok: true, count: granted})
  end

  @doc "Forces every pending catalyst to resolve, for deterministic e2e tests."
  def dawn(conn, _params) do
    case Accounts.resolve_token(get_session(conn, @session_key)) do
      {:ok, user} ->
        FarmStore.ensure(user.username)
        json(conn, %{ok: true, applied: FarmStore.apply_dawn_catalysts()})

      :error ->
        unauthorized(conn)
    end
  end

  @doc """
  Gives the signed-in player their own horse, for e2e coverage.

  Body: optional `{"color": "blackhorse"}`. Until the tomato quest hands over
  the first horse in-game, this is the only way a test can reach that state.
  """
  def horse(conn, params) do
    case Accounts.resolve_token(get_session(conn, @session_key)) do
      {:ok, user} ->
        FarmStore.ensure(user.username)
        set_player_horse(conn, user.username, Map.get(params, "color", "blackhorse"))

      :error ->
        unauthorized(conn)
    end
  end

  defp set_player_horse(conn, owner, color) do
    if is_binary(color) and color in ~w(blackhorse pintohorse whitehorse) do
      case FarmStore.set_horse(owner, color) do
        {:ok, farm} ->
          json(conn, %{ok: true, farm: farm})

        {:error, reason} ->
          conn |> put_status(:bad_request) |> json(%{ok: false, error: reason})
      end
    else
      conn |> put_status(:bad_request) |> json(%{ok: false, error: "invalid color"})
    end
  end

  @doc """
  Skips the world clock to daytime, for e2e runs that need an open market.

  Riding and the train both refuse to travel at night, and the clock runs on
  real time, so a suite that ignored it would fail for twelve minutes at a
  stretch.
  """
  def day(conn, _params) do
    case Accounts.resolve_token(get_session(conn, @session_key)) do
      {:ok, _user} ->
        json(conn, %{ok: true, time: Grange.WorldClock.skip_to_day()})

      :error ->
        unauthorized(conn)
    end
  end

  @doc "Unlocks the train for the signed-in player for e2e coverage."
  def train(conn, _params) do
    case Accounts.resolve_token(get_session(conn, @session_key)) do
      {:ok, user} ->
        FarmStore.ensure(user.username)
        unlock_player_train(conn, user.username)

      :error ->
        unauthorized(conn)
    end
  end

  defp unlock_player_train(conn, owner) do
    case NpcQuest.unlock_train(owner) do
      {:ok, %{farm: farm, npc: npc}} ->
        GrangeWeb.Endpoint.broadcast("farm:" <> owner, "npcUpdate", %{npc: npc})
        json(conn, %{ok: true, farm: farm, npc: npc})

      {:error, reason} ->
        conn |> put_status(:bad_request) |> json(%{ok: false, error: reason})
    end
  end

  defp fill_barn(_owner, nil), do: :ok

  defp fill_barn(owner, barn) when is_map(barn) do
    Enum.reduce_while(barn, :ok, fn {item, count}, :ok ->
      if is_binary(item) and is_integer(count) and count > 0 and Crops.get(item) do
        Barn.add(owner, item, count)
        {:cont, :ok}
      else
        {:halt, {:error, "invalid barn"}}
      end
    end)
  end

  defp fill_barn(_owner, _barn), do: {:error, "invalid barn"}

  defp unauthorized(conn) do
    conn |> put_status(:unauthorized) |> json(%{ok: false, error: "not signed in"})
  end
end
