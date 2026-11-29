import { supabase } from './supabase';

export async function fetchConversations(currentUserId) {
  const { data, error } = await supabase
    .from('conversations')
    .select(`
      id,
      participant_one,
      participant_two,
      last_message_text,
      last_message_at,
      created_at,
      user_one:profiles!conversations_participant_one_fkey (
        id,
        username,
        full_name,
        avatar_url,
        is_online,
        last_seen,
        privacy_settings
      ),
      user_two:profiles!conversations_participant_two_fkey (
        id,
        username,
        full_name,
        avatar_url,
        is_online,
        last_seen,
        privacy_settings
      )
    `)
    .or(`participant_one.eq.${currentUserId},participant_two.eq.${currentUserId}`)
    .order('last_message_at', { ascending: false });

  if (error) throw error;

  // Normalize so each conversation includes `otherUser`
  return (data || []).map((conv) => {
    const otherUser = conv.participant_one === currentUserId ? conv.user_two : conv.user_one;
    return {
      ...conv,
      otherUser,
    };
  });
}

export async function getOrCreateConversation(otherUserId) {
  const { data, error } = await supabase.rpc('get_or_create_conversation', {
    other_user_id: otherUserId,
  });
  if (error) throw error;
  return data;
}

export async function fetchMessages(conversationId, limit = 100) {
  const { data, error } = await supabase
    .from('messages')
    .select(`
      id,
      conversation_id,
      sender_id,
      content,
      is_read,
      created_at
    `)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

export async function sendMessage({ conversationId, senderId, content }) {
  const trimmed = (content || '').trim();
  if (!trimmed) throw new Error('Message cannot be empty.');
  if (trimmed.length > 2000) throw new Error('Message cannot exceed 2000 characters.');

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: trimmed,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function markConversationMessagesRead(conversationId, currentUserId) {
  const { error } = await supabase
    .from('messages')
    .update({ is_read: true })
    .eq('conversation_id', conversationId)
    .neq('sender_id', currentUserId)
    .eq('is_read', false);

  if (error) throw error;
}
