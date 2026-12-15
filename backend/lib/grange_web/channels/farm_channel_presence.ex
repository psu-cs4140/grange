defmodule GrangeWeb.FarmChannelPresence do
  @moduledoc """
  Presence, movement, chat, and emote helpers for `GrangeWeb.FarmChannel`.
  """

  import Phoenix.Channel, only: [broadcast: 3, broadcast!: 3]
  import Phoenix.Socket, only: [assign: 3]

  alias Grange.{Chat, WorldPosition}
  alias GrangeWeb.Presence

  # A client sends at ~10 Hz; this only guards against abusive or buggy loops.
  @min_move_interval_ms 50
  @min_emote_interval_ms 500
  @emotes ~w(wave cheer dance sit sleep shrug)

  @doc "Updates or tracks a user's presence in the given farm room."
  def track(username, owner, x, y) do
    topic = "farm:" <> owner
    meta = %{name: username, x: x, y: y, at: System.system_time(:millisecond)}

    case Presence.update(self(), topic, username, meta) do
      {:ok, _ref} -> :ok
      {:error, _reason} -> Presence.track(self(), topic, username, meta)
    end
  end

  @doc "Handles a throttled movement update in the farm room."
  def move(%{"x" => x, "y" => y}, socket) do
    user = socket.assigns[:user]
    owner = socket.assigns[:owner]
    now = System.monotonic_time(:millisecond)

    with %{username: username} <- user,
         true <- is_binary(owner),
         true <- throttle_open?(socket.assigns[:last_move_at], now),
         {:ok, {px, py}} <- WorldPosition.clamp_farm(x, y) do
      track(username, owner, px, py)
      {:reply, :ok, assign(socket, :last_move_at, now)}
    else
      _ -> {:reply, {:error, %{error: "move ignored"}}, socket}
    end
  end

  def move(_payload, socket),
    do: {:reply, {:error, %{error: "move ignored"}}, socket}

  @doc "Handles a room-scoped chat message."
  def chat(%{"text" => text}, socket) do
    user = socket.assigns[:user]
    owner = socket.assigns[:owner]
    now = System.monotonic_time(:millisecond)

    with %{username: username} <- user,
         true <- is_binary(owner),
         {:ok, line} <- Chat.normalize(text),
         {:ok, sent_at} <- Chat.throttle(socket.assigns[:chat_sent_at] || [], now) do
      broadcast!(socket, "chat", Chat.line_payload(username, line))
      {:reply, :ok, assign(socket, :chat_sent_at, sent_at)}
    else
      error -> chat_error(error, socket)
    end
  end

  def chat(_payload, socket),
    do: {:reply, {:error, %{error: "invalid message"}}, socket}

  defp chat_error({:error, :slow_down}, socket),
    do: {:reply, {:error, %{error: "slow down"}}, socket}

  defp chat_error({:error, reason}, socket) when is_binary(reason),
    do: {:reply, {:error, %{error: reason}}, socket}

  defp chat_error(_other, socket),
    do: {:reply, {:error, %{error: "not logged in"}}, socket}

  @doc "Handles a throttled cosmetic emote broadcast."
  def emote(%{"emote" => emote}, socket) do
    user = socket.assigns[:user]
    owner = socket.assigns[:owner]
    now = System.monotonic_time(:millisecond)

    cond do
      not (is_binary(emote) and emote in @emotes) ->
        {:reply, {:error, %{error: "unknown emote"}}, socket}

      is_nil(user) or not is_binary(owner) ->
        {:reply, {:error, %{error: "not logged in"}}, socket}

      not emote_throttle_open?(socket.assigns[:last_emote_at], now) ->
        {:reply, {:error, %{error: "emote ignored"}}, socket}

      true ->
        broadcast(socket, "emote", %{
          name: user.username,
          emote: emote,
          at: System.system_time(:millisecond)
        })

        {:reply, :ok, assign(socket, :last_emote_at, now)}
    end
  end

  def emote(_payload, socket),
    do: {:reply, {:error, %{error: "unknown emote"}}, socket}

  @doc "Pauses presence and farm chat while the player visits a hub."
  def pause(socket) do
    with %{username: username} <- socket.assigns[:user],
         owner when is_binary(owner) <- socket.assigns[:owner] do
      Presence.untrack(self(), "farm:" <> owner, username)
      {:reply, :ok, assign(socket, :chat_active, false)}
    else
      _ -> {:reply, {:error, %{error: "not logged in"}}, socket}
    end
  end

  @doc "Resumes presence and farm chat when the player returns to the farm."
  def resume(socket) do
    with %{username: username} <- socket.assigns[:user],
         owner when is_binary(owner) <- socket.assigns[:owner] do
      track(username, owner, nil, nil)
      {:reply, :ok, assign(socket, :chat_active, true)}
    else
      _ -> {:reply, {:error, %{error: "not logged in"}}, socket}
    end
  end

  defp throttle_open?(nil, _now), do: true
  defp throttle_open?(last, now), do: now - last >= @min_move_interval_ms

  defp emote_throttle_open?(nil, _now), do: true
  defp emote_throttle_open?(last, now), do: now - last >= @min_emote_interval_ms
end
