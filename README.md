# THREADLY

A modern, minimalist, responsive social media web application inspired by Instagram Threads — built with React, Vite, Tailwind CSS, and Supabase (Authentication, PostgreSQL, Storage, and Realtime).

---

## Features

- **Minimalist Threads-Inspired UI**: Black-and-white monochrome aesthetic with Light & Dark modes, smooth animations, skeleton loaders, and toast notifications.
- **Responsive 3-Column Layout**:
  - **Desktop**: Persistent left navigation sidebar, centered feed, right sidebar with suggested accounts & trending topics.
  - **Tablet**: Compact icon sidebar.
  - **Mobile**: Bottom navigation bar and full-width feed.
- **Home Feed**: **For You** and **Following** tabs, infinite scrolling, text & image posts, hashtag/mention parsing, like, comment, repost, bookmark, share, copy link, delete, report, and block user.
- **Post Composer**: 500-character counter, image upload with live preview and removal, modal & inline composers.
- **Threaded Comments**: Add comments, reply to comments (nested threads), like comments, and delete your own comments.
- **Authentication & Security**: Email/password login & registration (with profile picture upload), Google OAuth, password reset, protected routes, Row Level Security (RLS), and zero service-role keys exposed on the client.
- **User Profiles**: Avatar, full name, username, bio, website, join date, follower/following/post counts, Follow/Unfollow, Edit Profile, and tabs for Posts, Replies, Reposts, Media, and Saved bookmarks.
- **Search & Discovery**: Debounced search across users, `@usernames`, posts, and `#hashtags`, plus trending topics, trending posts, suggested accounts, and recent searches.
- **Real-Time Notifications**: Live notifications for likes, comments, follows, mentions, and reposts with read/unread filtering and Mark All as Read.
- **Real-Time Direct Messaging**: 1-to-1 conversations, live message delivery via Supabase Realtime, message history, timestamps, and online/offline presence indicators.
- **Settings**: Account editing, Light/Dark mode toggle, password updates, private profile & online status privacy controls, notification preferences, blocked users management, logout, and permanent account deletion.

---

## Tech Stack

- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router DOM, Lucide React
- **Backend**: Supabase (Auth, PostgreSQL, Storage, Realtime)

---

## Project Structure

```text
threadly/
├── public/
│   └── favicon.svg
├── supabase/
│   ├── 01_schema.sql          # Tables, indexes, triggers, functions, realtime
│   └── 02_rls_policies.sql    # Row Level Security & Storage bucket policies
├── src/
│   ├── assets/
│   │   └── logo.svg
│   ├── components/
│   │   ├── AppLayout.jsx
│   │   ├── AuthGuard.jsx
│   │   ├── Avatar.jsx
│   │   ├── BottomNavigation.jsx
│   │   ├── CommentSection.jsx
│   │   ├── CreatePost.jsx
│   │   ├── Modal.jsx
│   │   ├── Navbar.jsx
│   │   ├── PostCard.jsx
│   │   ├── RightSidebar.jsx
│   │   ├── Sidebar.jsx
│   │   ├── SkeletonLoader.jsx
│   │   ├── ThreadlyLogo.jsx
│   │   ├── ToastContainer.jsx
│   │   └── UserCard.jsx
│   ├── context/
│   │   ├── AuthContext.jsx
│   │   ├── ThemeContext.jsx
│   │   └── ToastContext.jsx
│   ├── hooks/
│   │   ├── useDebounce.js
│   │   ├── useInfiniteScroll.js
│   │   └── useRealtimeNotifications.js
│   ├── pages/
│   │   ├── ForgotPassword.jsx
│   │   ├── Home.jsx
│   │   ├── Login.jsx
│   │   ├── Messages.jsx
│   │   ├── Notifications.jsx
│   │   ├── PostDetail.jsx
│   │   ├── Profile.jsx
│   │   ├── Register.jsx
│   │   ├── ResetPassword.jsx
│   │   ├── Search.jsx
│   │   └── Settings.jsx
│   ├── services/
│   │   ├── messageService.js
│   │   ├── notificationService.js
│   │   ├── postService.js
│   │   ├── supabase.js
│   │   └── userService.js
│   ├── styles/
│   │   └── index.css
│   ├── utils/
│   │   ├── formatters.js
│   │   └── validators.js
│   ├── App.jsx
│   └── main.jsx
├── .env.example
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
└── vite.config.js
```

---

## Fix: `permission denied for table posts`

If the app shows repeated `permission denied for table posts` messages:

1. Open your Supabase project dashboard.
2. Select **SQL Editor** in the left menu.
3. Click **New query**.
4. Open `supabase/03_fix_table_permissions.sql` from this project.
5. Copy the complete SQL into the Supabase query editor and click **Run**.
6. Confirm the result lists `SELECT` for `anon` and the expected privileges for `authenticated`.
7. Refresh THREADLY and test the Home feed and Create Post.

This script adds PostgreSQL table grants; it does not disable Row Level Security. The existing policies in `02_rls_policies.sql` still control which rows users can access. If you have not initialized the database yet, run `01_schema.sql`, then `02_rls_policies.sql`, then this new `03_fix_table_permissions.sql` file.

The toast handler was also updated to suppress identical errors that arrive repeatedly within a short period. This only prevents duplicate popups; it does not replace fixing the database permissions.

## Setup Instructions

### 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com) and create a new project.
2. Open the **SQL Editor** in your Supabase Dashboard.
3. Run `supabase/01_schema.sql` first to create all 10 core tables (`profiles`, `posts`, `likes`, `comments`, `follows`, `notifications`, `messages`, `conversations`, `bookmarks`, `reposts`) plus supporting tables (`blocked_users`, `reports`), indexes, triggers, and Realtime publication.
4. Run `supabase/02_rls_policies.sql` second to enable Row Level Security policies and create the `avatars` and `post-images` Storage buckets with secure access policies.

### 2. Configure Authentication Providers

- In **Authentication → Providers**:
  - **Email**: Enabled by default. (Optional: disable "Confirm email" during local development for instant sign-up & avatar upload.)
  - **Google OAuth (required for Google sign-in / account linking):**
  1. In Google Cloud Console, create or select a project and configure the OAuth consent screen.
  2. Create an OAuth Client ID of type **Web application**.
  3. In **Authorized redirect URIs**, add the Supabase callback shown in Supabase **Authentication → Providers → Google**. It normally looks like `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`. Do not use your Vite localhost URL as Google's callback.
  4. Copy the Google Client ID and Client Secret into Supabase **Authentication → Providers → Google**, enable the provider, and save.
  5. In Supabase **Authentication → URL Configuration**, set the Site URL to `http://localhost:5173` for local development. Add `http://localhost:5173/` and `http://localhost:5173/settings` to Redirect URLs. Add your deployed site's origin and `/settings` there too after deployment.
  6. For account linking, keep Supabase identity linking enabled in the project's authentication settings. Sign in with the existing email account first, then open **Settings → Connected accounts → Connect Google**.
  7. Use the same Google account email as your existing THREADLY account only if you intend to link that identity. Google OAuth sign-in by itself may create a separate Supabase user if it is not linked.

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

Fill in your Supabase project credentials from **Project Settings → API**:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

> **Security Note**: Never place your Supabase `service_role` key in `.env` or any frontend code.

### 4. Install Dependencies & Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 5. Build for Production

```bash
npm run build
npm run preview
```


## Google OAuth troubleshooting

- `redirect_uri_mismatch`: The Google OAuth client's **Authorized redirect URI** must exactly match the Supabase callback URL displayed on the Google provider settings page.
- `provider is not enabled`: Enable Google under Supabase **Authentication → Providers** and save the Client ID and Client Secret.
- `redirect URL is not allowed`: Add the exact local/deployed app URL (including `/settings` for account linking) under Supabase **Authentication → URL Configuration → Redirect URLs**.
- `Invalid login credentials` / user not found: Google sign-in and email/password sign-in are separate identities until linked. Sign in with your existing account and use **Settings → Connected accounts** to link Google.
- `Supabase is not configured`: Copy `.env.example` to `.env`, fill in the Project URL and publishable/anon key, then restart `npm run dev`.
- Never put the Google Client Secret or Supabase `service_role` key in the Vite `.env` file. Only the Supabase project URL and publishable/anon key belong in the frontend.
