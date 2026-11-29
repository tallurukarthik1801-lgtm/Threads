import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Send,
  Plus,
  Search as SearchIcon,
  ArrowLeft,
  MessageCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import {
  fetchConversations,
  fetchMessages,
  getOrCreateConversation,
  markConversationMessagesRead,
  sendMessage,
} from '../services/messageService';
import { searchUsers } from '../services/userService';
import { supabase } from '../services/supabase';
import { formatMessageTime, formatRelativeTime } from '../utils/formatters';
import Navbar from '../components/Navbar';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import { Spinner, UserRowSkeleton } from '../components/SkeletonLoader';

export default function Messages() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(() => searchParams.get('c') || null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);

  // New chat modal state
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const debouncedUserQuery = useDebounce(userQuery, 300);
  const [userResults, setUserResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  const messagesEndRef = useRef(null);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    try {
      const data = await fetchConversations(user.id);
      setConversations(data);
    } catch (err) {
      toast.error(err.message || 'Could not load conversations.');
    } finally {
      setLoadingConvs(false);
    }
  }, [user, toast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Support ?to=<userId> deep link from Profile Message button
  useEffect(() => {
    const targetUserId = searchParams.get('to');
    if (!targetUserId || !user) return;

    getOrCreateConversation(targetUserId)
      .then((convId) => {
        setActiveConvId(convId);
        setSearchParams({ c: convId }, { replace: true });
        loadConversations();
      })
      .catch((err) => toast.error(err.message || 'Unable to start conversation.'));
  }, [searchParams, setSearchParams, user, loadConversations, toast]);

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeConvId || !user) {
      setMessages([]);
      return;
    }

    let mounted = true;
    setLoadingMsgs(true);

    fetchMessages(activeConvId)
      .then((data) => {
        if (!mounted) return;
        setMessages(data);
        markConversationMessagesRead(activeConvId, user.id).catch(() => {});
      })
      .catch((err) => toast.error(err.message || 'Could not load messages.'))
      .finally(() => {
        if (mounted) setLoadingMsgs(false);
      });

    // Real-time subscription for new messages in this conversation
    const channel = supabase
      .channel(`messages:${activeConvId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConvId}`,
        },
        (payload) => {
          const incoming = payload.new;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          if (incoming.sender_id !== user.id) {
            markConversationMessagesRead(activeConvId, user.id).catch(() => {});
          }
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [activeConvId, user, toast, loadConversations]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Search users for new chat
  useEffect(() => {
    const clean = debouncedUserQuery.trim();
    if (!clean) {
      setUserResults([]);
      return;
    }
    setSearchingUsers(true);
    searchUsers(clean, user?.id, 10)
      .then((res) => setUserResults(res.filter((u) => u.id !== user?.id)))
      .catch(() => {})
      .finally(() => setSearchingUsers(false));
  }, [debouncedUserQuery, user?.id]);

  const activeConversation = conversations.find((c) => c.id === activeConvId) || null;

  const handleSelectConversation = (convId) => {
    setActiveConvId(convId);
    setSearchParams({ c: convId }, { replace: true });
  };

  const handleStartChatWith = async (targetUser) => {
    try {
      const convId = await getOrCreateConversation(targetUser.id);
      setNewChatOpen(false);
      setUserQuery('');
      await loadConversations();
      handleSelectConversation(convId);
    } catch (err) {
      toast.error(err.message || 'Could not start chat.');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeConvId || !user || !messageText.trim() || sending) return;

    const draft = messageText;
    setMessageText('');
    setSending(true);

    try {
      const saved = await sendMessage({
        conversationId: activeConvId,
        senderId: user.id,
        content: draft,
      });
      setMessages((prev) => {
        if (prev.some((m) => m.id === saved.id)) return prev;
        return [...prev, saved];
      });
      loadConversations();
    } catch (err) {
      setMessageText(draft);
      toast.error(err.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const otherUserOnline =
    activeConversation?.otherUser?.privacy_settings?.show_online_status !== false &&
    activeConversation?.otherUser?.is_online;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] md:h-screen">
      <Navbar
        title="Messages"
        rightContent={
          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-black text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        }
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Conversation List Pane */}
        <div
          className={`${
            activeConvId ? 'hidden sm:flex' : 'flex'
          } flex-col w-full sm:w-64 md:w-72 border-r thread-border overflow-y-auto shrink-0`}
        >
          {loadingConvs ? (
            <div className="p-4 space-y-2">
              <UserRowSkeleton />
              <UserRowSkeleton />
              <UserRowSkeleton />
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-8 text-center space-y-3 my-auto">
              <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-neutral-900 flex items-center justify-center mx-auto">
                <MessageCircle className="w-5 h-5 text-neutral-500" />
              </div>
              <p className="text-sm font-semibold">No messages yet</p>
              <p className="text-xs text-neutral-500">
                Start a direct conversation with someone on THREADLY.
              </p>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="thread-btn-primary text-xs py-2 px-4"
              >
                New message
              </button>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
              {conversations.map((conv) => {
                const other = conv.otherUser;
                const selected = conv.id === activeConvId;
                const isOnline =
                  other?.privacy_settings?.show_online_status !== false && other?.is_online;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full flex items-center gap-3 p-3.5 text-left transition-colors ${
                      selected
                        ? 'bg-neutral-100 dark:bg-neutral-900'
                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
                    }`}
                  >
                    <Avatar
                      src={other?.avatar_url}
                      name={other?.full_name}
                      username={other?.username}
                      size="md"
                      showStatus
                      isOnline={isOnline}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">
                          {other?.full_name || other?.username}
                        </p>
                        <span className="text-[11px] text-neutral-400 shrink-0">
                          {formatRelativeTime(conv.last_message_at)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 truncate mt-0.5">
                        {conv.last_message_text || `@${other?.username}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Chat Thread Pane */}
        <div
          className={`${
            activeConvId ? 'flex' : 'hidden sm:flex'
          } flex-1 flex-col min-w-0 bg-white dark:bg-[#0a0a0a]`}
        >
          {!activeConversation ? (
            <div className="m-auto text-center p-8 space-y-2">
              <MessageCircle className="w-8 h-8 text-neutral-400 mx-auto" />
              <p className="text-sm font-semibold">Select a conversation</p>
              <p className="text-xs text-neutral-500">
                Choose an existing chat or start a new one.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center gap-3 px-4 py-3 border-b thread-border">
                <button
                  type="button"
                  onClick={() => {
                    setActiveConvId(null);
                    setSearchParams({}, { replace: true });
                  }}
                  className="sm:hidden p-1.5 -ml-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                <Link
                  to={`/profile/${activeConversation.otherUser?.username}`}
                  className="flex items-center gap-3 min-w-0 group"
                >
                  <Avatar
                    src={activeConversation.otherUser?.avatar_url}
                    name={activeConversation.otherUser?.full_name}
                    username={activeConversation.otherUser?.username}
                    size="sm"
                    showStatus
                    isOnline={otherUserOnline}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate group-hover:underline">
                      {activeConversation.otherUser?.full_name ||
                        activeConversation.otherUser?.username}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {otherUserOnline ? 'Online' : `@${activeConversation.otherUser?.username}`}
                    </p>
                  </div>
                </Link>
              </div>

              {/* Message History */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {loadingMsgs ? (
                  <div className="flex justify-center py-8">
                    <Spinner size="sm" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-neutral-500 text-center py-8">
                    Say hello to @{activeConversation.otherUser?.username}
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.sender_id === user?.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                            isMine
                              ? 'bg-neutral-900 text-white dark:bg-white dark:text-black rounded-br-sm'
                              : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 rounded-bl-sm'
                          }`}
                        >
                          {msg.content}
                        </div>
                        <span className="text-[10px] text-neutral-400 mt-1 px-1">
                          {formatMessageTime(msg.created_at)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleSend}
                className="p-3 border-t thread-border flex items-center gap-2"
              >
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value.slice(0, 2000))}
                  placeholder="Write a message..."
                  className="thread-input rounded-full py-2.5"
                />
                <button
                  type="submit"
                  disabled={!messageText.trim() || sending}
                  className="thread-btn-primary p-2.5 shrink-0"
                  aria-label="Send message"
                >
                  {sending ? <Spinner size="sm" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* New Chat Modal */}
      <Modal
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="New Message"
        maxWidth="max-w-md"
      >
        <div className="p-4 space-y-4">
          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search user by name or @username..."
              className="thread-input pl-10 rounded-full"
              autoFocus
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/70">
            {searchingUsers ? (
              <div className="py-6 flex justify-center">
                <Spinner size="sm" />
              </div>
            ) : userResults.length === 0 ? (
              <p className="text-xs text-neutral-500 text-center py-6">
                {userQuery.trim() ? 'No users found.' : 'Type a name to find someone to message.'}
              </p>
            ) : (
              userResults.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => handleStartChatWith(target)}
                  className="w-full flex items-center gap-3 py-3 px-2 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors text-left"
                >
                  <Avatar
                    src={target.avatar_url}
                    name={target.full_name}
                    username={target.username}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {target.full_name || target.username}
                    </p>
                    <p className="text-xs text-neutral-500 truncate">@{target.username}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
