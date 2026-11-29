import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchPostById } from '../services/postService';
import Navbar from '../components/Navbar';
import PostCard from '../components/PostCard';
import { FeedSkeleton } from '../components/SkeletonLoader';

export default function PostDetail() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchPostById(postId, user?.id)
      .then((data) => {
        if (mounted) setPost(data);
      })
      .catch(() => {
        if (mounted) setPost(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [postId, user?.id]);

  return (
    <div>
      <Navbar title="Thread" showBack />

      {loading ? (
        <FeedSkeleton count={1} />
      ) : !post ? (
        <div className="p-12 text-center space-y-2">
          <p className="text-sm font-bold">Thread not found</p>
          <p className="text-xs text-neutral-500">This post may have been deleted.</p>
        </div>
      ) : (
        <PostCard
          post={post}
          defaultCommentsOpen={true}
          onDelete={() => navigate('/')}
        />
      )}
    </div>
  );
}
