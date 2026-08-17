-- ==========================================
-- SUPABASE DATABASE SETUP & POLICIES
-- Copy and paste this script into your Supabase SQL Editor.
-- ==========================================

-- 1. Create Public Tables
CREATE TABLE IF NOT EXISTS public.users (
    id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
    email TEXT NOT NULL,
    role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.monograms (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    price NUMERIC NOT NULL CHECK (price >= 0),
    category TEXT NOT NULL,
    thumbnail_url TEXT,
    original_file_path TEXT,
    original_file_name TEXT NOT NULL,
    allow_physical_embroidery BOOLEAN DEFAULT false,
    stitch_count INTEGER,
    color_count INTEGER,
    dimensions JSONB,
    stitch_density TEXT,
    optimal_fabric JSONB,
    hoop_size TEXT,
    tags JSONB,
    available_formats JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    image_url TEXT,
    allow_physical_embroidery BOOLEAN DEFAULT false,
    stitch_count INTEGER,
    color_count INTEGER,
    dimension_keys JSONB,
    default_dimensions JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.purchases (
    id TEXT PRIMARY KEY, -- Format: '{user_id}_{monogram_id}'
    order_id TEXT,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    user_email TEXT NOT NULL,
    monogram_id UUID REFERENCES public.monograms(id) ON DELETE CASCADE NOT NULL,
    monogram_name TEXT NOT NULL,
    price NUMERIC NOT NULL,
    paid BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    paid_at TIMESTAMP WITH TIME ZONE DEFAULT null
);

-- Enable RLS on Public Tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monograms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

-- 2. Configure Row Level Security (RLS) Policies on Database Tables

-- Users Policies
CREATE POLICY "Allow read access to authenticated profiles"
ON public.users FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Allow users to update their own profile"
ON public.users FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

CREATE POLICY "Allow admin full access to profiles"
ON public.users FOR ALL
TO authenticated
USING ((SELECT role FROM public.users WHERE id = auth.uid()) = 'admin');

-- Monograms Policies
CREATE POLICY "Allow public read access to monograms"
ON public.monograms FOR SELECT
USING (true);

CREATE POLICY "Allow admins full access to monograms"
ON public.monograms FOR ALL
TO authenticated
USING ((SELECT role FROM public.users WHERE id = auth.uid()) = 'admin');

-- Categories Policies
CREATE POLICY "Allow public read access to categories"
ON public.categories FOR SELECT
USING (true);

CREATE POLICY "Allow admins full access to categories"
ON public.categories FOR ALL
TO authenticated
USING ((SELECT role FROM public.users WHERE id = auth.uid()) = 'admin');

-- Purchases Policies
CREATE POLICY "Allow users to read their own purchases"
ON public.purchases FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Allow users to request a purchase"
ON public.purchases FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id AND paid = false);

CREATE POLICY "Allow admins full access to purchases"
ON public.purchases FOR ALL
TO authenticated
USING ((SELECT role FROM public.users WHERE id = auth.uid()) = 'admin');


-- 3. Set Up Storage Buckets
-- Note: Make sure to run this SQL in your editor. Supabase stores buckets in the `storage.buckets` table.
INSERT INTO storage.buckets (id, name, public)
VALUES ('thumbnails', 'thumbnails', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('originals', 'originals', false)
ON CONFLICT (id) DO NOTHING;


-- 4. Configure Storage Policies on `storage.objects` table

-- Thumbnails (Publicly readable, writeable by admin)
CREATE POLICY "Allow public read access to thumbnails"
ON storage.objects FOR SELECT
USING (bucket_id = 'thumbnails');

CREATE POLICY "Allow admins full access to thumbnails"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'thumbnails' 
  AND (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
);

-- Originals (Private, readable by admin or paid customer, writeable by admin)
CREATE POLICY "Allow read access to original monogram if paid or admin"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'originals'
  AND (
    -- Admin check
    (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
    OR
    -- Paid check: folder structure is 'originals/{monogram_id}/{file_name}'
    -- name column represents 'monogram_id/file_name' inside the bucket
    EXISTS (
      SELECT 1 FROM public.purchases
      WHERE user_id = auth.uid()
      AND monogram_id = CAST(split_part(name, '/', 1) AS UUID)
      AND paid = true
    )
  )
);

CREATE POLICY "Allow admins full access to originals"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'originals' 
  AND (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
);
