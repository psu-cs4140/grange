defmodule GrangeWeb.FarmChannel do
  @moduledoc """
  A single farm's room: presence for visitors plus farm actions.

  Owners always join. Strangers may join a public farm read-only, and may act
  only while the owner has enabled visitor editing. Identity comes from the
  session, never the client, and the persisted settings are re-checked on every
  action so revoking edit permission takes effect immediately.

  Admins may also rearrange props on any farm, and the owner manages the barn
  through the `barnAction` event.
  """

  use Phoenix.Channel

  import GrangeWeb.FarmChannelAuth

  # Chat is the one event that must be filtered per socket: a visitor whose
  # presence is paused (standing in town) keeps the channel for owner-only
  # actions but must not hear the farm. Other events are pushed automatically.
  intercept(["chat"])

  alias Grange.{
    Accounts,
    FarmAnimals,
    FarmCycle,
    FarmPresence,
    FarmProps,
    FarmStore,
    Inventory,
    NpcQuest
  }

  alias GrangeWeb.{
    FarmChannelActions,
    FarmChannelPresence,
    FarmChannelSocial,
    FarmChannelStoryline,
    Presence
  }

  @impl true
  def join("farm:" <> owner, _payload, socket) do
    case socket.assigns[:user] do
      %{username: username} = user ->
        join_farm(owner, username, user, socket)

      _ ->
        {:error, %{error: "not logged in"}}
    end
  end

  defp join_farm(owner, username, user, socket) do
    # Every account that can act needs its own farm row first: inventory and
    # barn rows reference `farms.owner`, and a visitor may plant with seeds.
    FarmStore.ensure(username)

    # Admins join any farm so they can rearrange buildings anywhere. Re-read the
    # flag from the database instead of trusting anything copied onto the socket.
    admin? = Accounts.admin?(Map.get(user, :id))

    with true <- FarmStore.has_farm?(owner) || {:error, "Farm not found"},
         :ok <- FarmChannelStoryline.check_visitor(owner, username, admin?) do
      FarmPresence.join(owner, username)
      FarmChannelPresence.track(username, owner, nil, nil)
      send(self(), :after_join)

      socket =
        socket
        |> assign(:owner, owner)
        |> assign(:chat_active, true)
        |> assign(:chat_sent_at, [])

      {:ok, %{farm: FarmStore.view(owner), npc: npc_status(owner, username)}, socket}
    else
      {:error, reason} -> {:error, %{error: reason}}
    end
  end

  @impl true
  def handle_info(:after_join, socket) do
    push(socket, "presence_state", Presence.list(socket))
    {:noreply, socket}
  end

  @impl true
  def handle_in("farmAction", %{"action" => action}, socket) do
    if is_map(action) and action["kind"] in ["place_animal", "remove_animal"] do
      authorize_owner(socket, fn owner -> FarmChannelActions.act(socket, owner, owner, action) end)
    else
      authorize_edit(socket, fn owner, actor ->
        FarmChannelActions.act(socket, owner, actor, action)
      end)
    end
  end

  @impl true
  def handle_in("gateAction", %{"action" => action}, socket) do
    case socket.assigns[:user] do
      nil -> {:reply, {:error, %{error: "not logged in"}}, socket}
      _user -> FarmChannelActions.gate_act(socket, socket.assigns[:owner], action)
    end
  end

  @impl true
  def handle_in("animalCheckpoint", step, socket) do
    authorize_owner(socket, fn owner ->
      case FarmAnimals.checkpoint(owner, step) do
        {:ok, position} ->
          broadcast_from!(socket, "animalPosition", position)
          {:reply, {:ok, position}, socket}

        {:error, reason} ->
          {:reply, {:error, %{error: reason}}, socket}
      end
    end)
  end

  @impl true
  def handle_in("livestockProduct", %{"action" => action} = payload, socket)
      when action in ["collect", "butcher"] do
    authorize_owner(socket, fn owner ->
      result =
        if action == "collect",
          do: Grange.LivestockProduction.collect(owner, payload["id"]),
          else: Grange.LivestockProduction.butcher(owner, payload["species"])

      case result do
        {:ok, item} -> {:reply, {:ok, %{item: item}}, socket}
        {:error, reason} -> {:reply, {:error, %{error: reason}}, socket}
      end
    end)
  end

  def handle_in("sellProduce", %{"item" => item, "count" => count}, socket) do
    authorize_owner(socket, fn owner -> FarmChannelActions.sell(socket, owner, item, count) end)
  end

  @impl true
  def handle_in("useCatalyst", %{"item" => item}, socket) when is_binary(item) do
    authorize_owner(socket, fn owner -> FarmChannelActions.use_catalyst(socket, owner, item) end)
  end

  def handle_in("useCatalyst", _payload, socket),
    do: {:reply, {:error, %{error: "invalid catalyst"}}, socket}

  # Same callback family as useCatalyst above: one @impl true covers the group.
  def handle_in("usePotion", %{"item" => item}, socket) when is_binary(item) do
    authorize_owner(socket, fn owner -> FarmChannelActions.use_potion(socket, owner, item) end)
  end

  def handle_in("usePotion", _payload, socket),
    do: {:reply, {:error, %{error: "invalid potion"}}, socket}

  @impl true
  def handle_in("fillBucket", _payload, socket) do
    authorize_owner(socket, fn owner -> FarmChannelActions.fill_bucket(socket, owner) end)
  end

  @impl true
  def handle_in("troughAction", %{"action" => action}, socket) when is_map(action) do
    authorize_owner(socket, fn owner -> FarmChannelActions.trough_act(socket, owner, action) end)
  end

  def handle_in("troughAction", _payload, socket),
    do: {:reply, {:error, %{error: "invalid trough action"}}, socket}

  @impl true
  def handle_in("dismissRunawayNotice", _payload, socket) do
    authorize_owner(socket, fn owner -> FarmChannelActions.dismiss_runaway(socket, owner) end)
  end

  # The farmhand's quest is owner-only: he stands on the owner's farm and
  # trades from the owner's barn and wallet.
  @impl true
  def handle_in("npcIntroSeen", _payload, socket) do
    authorize_owner(socket, fn owner ->
      {:reply, {:ok, %{npc: NpcQuest.intro_seen(owner)}}, socket}
    end)
  end

  @impl true
  def handle_in("npcSell", %{"item" => item}, socket) do
    authorize_owner(socket, fn owner -> FarmChannelActions.sell_to_npc(socket, owner, item) end)
  end

  def handle_in("npcSell", _payload, socket),
    do: {:reply, {:error, %{error: "invalid trade"}}, socket}

  @impl true
  def handle_in("storylineAction", %{"action" => "advance", "stage" => stage}, socket) do
    authorize_owner(socket, fn owner ->
      case FarmChannelStoryline.advance(owner, stage) do
        {:ok, npc} -> {:reply, {:ok, %{npc: npc}}, socket}
        {:error, reason} -> {:reply, {:error, %{error: reason}}, socket}
      end
    end)
  end

  def handle_in("storylineAction", %{"action" => "unlock_train"}, socket) do
    authorize_owner(socket, fn owner ->
      case FarmChannelStoryline.unlock_train(owner) do
        {:ok, result} -> {:reply, {:ok, result}, socket}
        {:error, reason} -> {:reply, {:error, %{error: reason}}, socket}
      end
    end)
  end

  def handle_in("storylineAction", _payload, socket) do
    {:reply, {:error, %{error: "invalid storyline action"}}, socket}
  end

  @impl true
  def handle_in("farmPropAction", %{"action" => action}, socket) do
    if FarmProps.owner_only?(action) do
      authorize_owner(socket, fn owner -> FarmChannelActions.prop_act(socket, owner, action) end)
    else
      authorize_prop(socket, fn owner -> FarmChannelActions.prop_act(socket, owner, action) end)
    end
  end

  @impl true
  def handle_in("breweryAction", %{"action" => action}, socket) do
    authorize_owner(socket, fn owner -> FarmChannelActions.brewery_act(socket, owner, action) end)
  end

  @impl true
  def handle_in("barnAction", %{"action" => action}, socket) do
    authorize_owner(socket, fn owner -> FarmChannelActions.barn_act(socket, owner, action) end)
  end

  @impl true
  def handle_in("greenhouseAction", %{"action" => action}, socket) do
    authorize_owner(socket, fn owner -> greenhouse_act(socket, owner, action) end)
  end

  @impl true
  def handle_in("trainAction", %{"action" => action}, socket) do
    authorize_owner(socket, fn owner -> FarmChannelActions.train_act(socket, owner, action) end)
  end

  @impl true
  def handle_in("updateSettings", payload, socket) when is_map(payload) do
    authorize_owner(socket, fn owner ->
      FarmChannelActions.update_settings(socket, owner, payload)
    end)
  end

  def handle_in("updateSettings", _payload, socket),
    do: {:reply, {:error, %{error: "invalid settings"}}, socket}

  @impl true
  def handle_in("move", payload, socket),
    do: FarmChannelPresence.move(payload, socket)

  # Room chat: only this farm's current occupants can hear it. The author comes
  # from the session, and a visitor who travelled into town has presence paused
  # (see `handle_out/3`), so they stop hearing the farm behind them.
  @impl true
  def handle_in("chat", payload, socket),
    do: FarmChannelPresence.chat(payload, socket)

  # Emotes are cosmetic, like gate toggling: anyone in the room may play one,
  # including visitors when the owner has editing turned off.
  @impl true
  def handle_in("emote", payload, socket),
    do: FarmChannelPresence.emote(payload, socket)

  # Farm presence is paused while the player travels into a hub; the channel
  # stays joined so owner-only actions such as selling produce still work.
  @impl true
  def handle_in("pausePresence", _payload, socket),
    do: FarmChannelPresence.pause(socket)

  @impl true
  def handle_in("resumePresence", _payload, socket),
    do: FarmChannelPresence.resume(socket)

  # Farm chat is room-scoped, not subscription-scoped: a player whose presence
  # is paused (standing in town) keeps the channel for owner-only actions but
  # must not hear the farm behind them.
  @impl true
  def handle_in("sleep", _payload, socket), do: FarmChannelSocial.sleep(socket)

  @impl true
  def handle_in("skipToNight", _payload, socket), do: FarmChannelSocial.skip_to_night(socket)

  @impl true
  def handle_in("sleepVote", %{"decision" => decision}, socket)
      when decision in ["accept", "decline"],
      do: FarmChannelSocial.sleep_vote(socket, decision)

  def handle_in("sleepVote", _payload, socket),
    do: {:reply, {:error, %{error: "invalid vote"}}, socket}

  @impl true
  def handle_in("advanceCycle", _payload, socket) do
    with_user(socket, fn owner, username ->
      if owner == username do
        FarmCycle.advance(owner)
        {:reply, :ok, socket}
      else
        {:reply, {:error, %{error: "only the farm owner can advance a cycle"}}, socket}
      end
    end)
  end

  # Farm chat is room-scoped, not subscription-scoped: a player whose presence
  # is paused (standing in town) keeps the channel for owner-only actions but
  # must not hear the farm behind them.
  @impl true
  def handle_out("chat", payload, socket) do
    if socket.assigns[:chat_active], do: push(socket, "chat", payload)
    {:noreply, socket}
  end

  defp npc_status(owner, username) when owner == username, do: NpcQuest.status(owner)
  defp npc_status(_owner, _username), do: nil

  defp greenhouse_act(socket, owner, action) do
    case FarmStore.greenhouse_action(owner, action, owner) do
      {:ok, :ok} ->
        reply = %{seeds: Inventory.seeds(owner)}
        {:reply, {:ok, reply}, socket}

      {:error, reason} ->
        {:reply, {:error, %{error: reason}}, socket}
    end
  end
end
