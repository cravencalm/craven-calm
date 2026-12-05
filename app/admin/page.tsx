"use client";

import { useState, useEffect, Fragment } from "react";
import { supabase } from "@/lib/supabase";
import JSZip from "jszip";
import type { Session } from "@supabase/supabase-js";

type Product = {
  id: number;
  name: string;
  price_cents: number;
  youtube_id: string | null;
  mp3_preview_url: string | null;
  zip_file_url: string | null;
  image_url: string | null;
  audio_length: string | null;
  is_physical?: boolean;
  category?: string | null;
  tracks?: { name: string; url: string; duration?: string }[] | null;
};

type FeaturedVideo = {
  id: number;
  title: string;
  youtube_url: string;
  sort_order: number;
};

type Subscriber = {
  id: number;
  email: string;
  created_at: string;
};

type Purchase = {
  id: string;
  stripe_session_id: string;
  customer_email: string;
  customer_name: string | null;
  product_id: number | null;
  product_name: string;
  amount_total: number;
  currency: string;
  is_physical: boolean;
  shipping_address: any | null;
  created_at: string;
};

type Book = {
  id: number;
  title: string;
  author: string;
  description: string | null;
  image_url: string | null;
  bookshop_url: string;
  category: "Horror" | "Meditation" | "Mystery" | "Western" | null;
  is_featured: boolean;
  sort_order: number;
};

type Ebook = {
  id: number;
  title: string;
  author: string;
  description: string | null;
  price_cents: number;
  image_url: string | null;
  file_url: string;
  is_featured: boolean;
  sort_order: number;
};

/** Extract the 11-char YouTube video ID from any common URL format */
function extractYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function normalizeTitleCase(str: string): string {
  if (!str) return str;
  if (str === str.toUpperCase() && str.length > 1) {
    const minorWords = new Set(["a", "an", "the", "and", "but", "or", "for", "nor", "on", "at", "to", "by", "from", "of", "in", "with", "v", "vs", "via"]);
    return str
      .toLowerCase()
      .split(" ")
      .map((word, index) => {
        if (!word) return word;
        if (index > 0 && minorWords.has(word)) {
          return word;
        }
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
  }
  return str;
}

export default function AdminDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [productName, setProductName] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [youtubeId, setYoutubeId] = useState("");
  const [audioLength, setAudioLength] = useState("");
  const [status, setStatus] = useState("");
  const [mp3Url, setMp3Url] = useState("");
  const [zipUrl, setZipUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [productTracks, setProductTracks] = useState<{ name: string; url: string; duration?: string }[]>([]);
  const [pendingZipFile, setPendingZipFile] = useState<File | null>(null);
  const [hostingMode, setHostingMode] = useState<"supabase" | "external">("supabase");
  const [manualBaseUrl, setManualBaseUrl] = useState("");

  // Gelato / Physical state
  const [isPhysical, setIsPhysical] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["gothic"]);

  const CATEGORIES = [
    { id: "gothic", label: "Gothic", group: "Music Releases" },
    { id: "sleep-relaxation", label: "Sleep & Relaxation", group: "Music Releases" },
    { id: "western", label: "Western / Folk", group: "Music Releases" },
    { id: "world-music", label: "World Music", group: "Music Releases" },
    { id: "uplifting", label: "Uplifting", group: "Music Releases" },
    { id: "meditation", label: "Meditation", group: "Music Releases" },
    { id: "hip-hop", label: "Hip Hop", group: "Music Releases" },
    { id: "blues", label: "Blues", group: "Music Releases" },
    { id: "lo-fi", label: "Lo-fi", group: "Music Releases" },
    { id: "psychill", label: "Psychill", group: "Music Releases" },
    { id: "chillwave", label: "Chillwave", group: "Music Releases" },
    { id: "slushwave", label: "Slushwave", group: "Music Releases" },
    { id: "50s", label: "50's", group: "Music Releases" },
    { id: "country", label: "Country", group: "Music Releases" },
    { id: "holiday", label: "Holiday", group: "Music Releases" },
    { id: "wall-art", label: "Wall-Art", group: "Artwork" },
    { id: "mobile-wallpaper", label: "Mobile Wallpapers", group: "Artwork" },
    { id: "limited-print", label: "Limited Print", group: "Artwork" },
    { id: "sculpture", label: "Sculpture", group: "Artwork" },
    { id: "session-dark-calm", label: "Dark Calm", group: "Guided Sessions" },
    { id: "session-gothic-meditation", label: "Gothic Meditation", group: "Guided Sessions" },
  ];

  // Featured Videos state
  const [videos, setVideos] = useState<FeaturedVideo[]>([]);
  const [videoTitle, setVideoTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoStatus, setVideoStatus] = useState("");
  const [videoLoading, setVideoLoading] = useState(false);

  // Subscribers state
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [subscribersLoading, setSubscribersLoading] = useState(false);

  // Books state
  const [books, setBooks] = useState<Book[]>([]);
  const [bookTitle, setBookTitle] = useState("");
  const [bookAuthor, setBookAuthor] = useState("");
  const [bookDescription, setBookDescription] = useState("");
  const [bookShopUrl, setBookShopUrl] = useState("");
  const [bookImageUrl, setBookImageUrl] = useState("");
  const [bookCategory, setBookCategory] = useState<"Horror" | "Meditation" | "Mystery" | "Western" | "">("");
  const [isBookFeatured, setIsBookFeatured] = useState(false);
  const [bookStatus, setBookStatus] = useState("");
  const [bookLoading, setBookLoading] = useState(false);
  const [bookEditingId, setBookEditingId] = useState<number | null>(null);

  // eBooks state
  const [ebooks, setEbooks] = useState<any[]>([]);
  const [ebookTitle, setEbookTitle] = useState("");
  const [ebookAuthor, setEbookAuthor] = useState("");
  const [ebookDescription, setEbookDescription] = useState("");
  const [ebookPrice, setEbookPrice] = useState("");
  const [ebookImageUrl, setEbookImageUrl] = useState("");
  const [ebookFileUrl, setEbookFileUrl] = useState("");
  const [isEbookFeatured, setIsEbookFeatured] = useState(false);
  const [ebookStatus, setEbookStatus] = useState("");
  const [ebookLoading, setEbookLoading] = useState(false);
  const [ebookEditingId, setEbookEditingId] = useState<number | null>(null);

  // Purchases state
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [purchasesLoading, setPurchasesLoading] = useState(false);
  const [purchaseSearch, setPurchaseSearch] = useState("");
  const [purchaseFilter, setPurchaseFilter] = useState<"all" | "physical" | "digital">("all");
  const [expandedPurchaseId, setExpandedPurchaseId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [largeText, setLargeText] = useState(true);

  // Auth state
  const [session, setSession] = useState<Session | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) { fetchProducts(); fetchVideos(); fetchSubscribers(); fetchBooks(); fetchEbooks(); fetchPurchases(); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) { fetchProducts(); fetchVideos(); fetchSubscribers(); fetchBooks(); fetchEbooks(); fetchPurchases(); }
      else { setProducts([]); setVideos([]); setSubscribers([]); setBooks([]); setEbooks([]); setPurchases([]); }
    });
    return () => subscription.unsubscribe();
  }, []);

  const fetchPurchases = async () => {
    setPurchasesLoading(true);
    const { data } = await supabase.from("purchases").select("*").order("created_at", { ascending: false });
    if (data) setPurchases(data);
    setPurchasesLoading(false);
  };

  const handleSyncPurchases = async () => {
    if (!session?.access_token) return;
    setSyncing(true);
    try {
      const response = await fetch("/api/admin/sync-purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: session.access_token })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        alert(`Successfully synced ${data.synced} past purchases from Stripe!`);
        fetchPurchases();
      } else {
        alert(`Failed to sync purchases: ${data.error || "Unknown error"}`);
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    const { data } = await supabase.from("products").select("*").order("id", { ascending: false });
    if (data) {
      // Filter out ebooks from products list
      const filtered = data.filter(p => !(p.category || "").split(",").includes("ebook"));
      setProducts(filtered);
    }
    setLoading(false);
  };

  const fetchVideos = async () => {
    const { data } = await supabase.from("featured_videos").select("*").order("sort_order", { ascending: true });
    if (data) setVideos(data);
  };

  const fetchSubscribers = async () => {
    setSubscribersLoading(true);
    const { data } = await supabase.from("subscribers").select("*").order("created_at", { ascending: false });
    if (data) setSubscribers(data);
    setSubscribersLoading(false);
  };

  const fetchBooks = async () => {
    setBookLoading(true);
    const { data } = await supabase.from("books").select("*").order("sort_order", { ascending: true });
    if (data) setBooks(data);
    setBookLoading(false);
  };

  const handleDatabaseError = (error: any, setStatusFn: (msg: string) => void) => {
    console.error("Database Error:", error);
    const msg = error.message || "";
    if (msg.includes("JWT") || msg.toLowerCase().includes("expired") || msg.includes("token")) {
      setStatusFn("❌ Session expired. Please Sign Out and Sign In again to refresh your login.");
    } else {
      setStatusFn(`❌ Error: ${msg}`);
    }
  };

  const fetchEbooks = async () => {
    setEbookLoading(true);
    const { data } = await supabase
      .from("products")
      .select("*")
      .like("category", "%ebook%")
      .order("id", { ascending: false });
    if (data) setEbooks(data);
    setEbookLoading(false);
  };

  const handleSelectEbook = (ebook: any | null) => {
    setEbookStatus("");
    if (ebook) {
      setEbookEditingId(ebook.id);
      setEbookTitle(ebook.name);
      setEbookAuthor(ebook.audio_length || "");
      setEbookDescription(ebook.youtube_id || "");
      setEbookPrice((ebook.price_cents / 100).toString());
      setEbookImageUrl(ebook.image_url || "");
      setEbookFileUrl(ebook.zip_file_url || "");
      setIsEbookFeatured(ebook.category ? ebook.category.split(',').includes("featured") : false);
    } else {
      resetEbookForm();
    }
  };

  const resetEbookForm = () => {
    setEbookEditingId(null);
    setEbookTitle("");
    setEbookAuthor("");
    setEbookDescription("");
    setEbookPrice("");
    setEbookImageUrl("");
    setEbookFileUrl("");
    setIsEbookFeatured(false);
    setEbookStatus("");
  };

  const handleSaveEbook = async (e: React.FormEvent) => {
    e.preventDefault();
    setEbookStatus("Saving eBook...");
    const priceNum = Number(ebookPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      setEbookStatus("❌ Invalid price. Please enter a positive number.");
      return;
    }
    if (!ebookFileUrl) {
      setEbookStatus("❌ eBook download file/link is required.");
      return;
    }
    
    const categoriesList = ["ebook"];
    if (isEbookFeatured) categoriesList.push("featured");
    
    const payload = {
      name: ebookTitle,
      price_cents: Math.round(priceNum * 100),
      image_url: ebookImageUrl || null,
      zip_file_url: ebookFileUrl,
      audio_length: ebookAuthor || null, // Store author in audio_length
      youtube_id: ebookDescription || null, // Store description in youtube_id
      is_physical: false,
      category: categoriesList.join(","),
      tracks: null,
      mp3_preview_url: null
    };

    if (ebookEditingId) {
      const { error } = await supabase.from("products").update(payload).eq("id", ebookEditingId);
      if (error) handleDatabaseError(error, setEbookStatus);
      else { setEbookStatus("✅ eBook updated!"); fetchEbooks(); resetEbookForm(); }
    } else {
      const { error } = await supabase.from("products").insert([payload]);
      if (error) handleDatabaseError(error, setEbookStatus);
      else { setEbookStatus("✅ eBook added!"); fetchEbooks(); resetEbookForm(); }
    }
  };

  const handleDeleteEbook = async (id: number, title: string) => {
    if (!confirm(`Delete "${title}"?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) handleDatabaseError(error, setEbookStatus);
    else { setEbookStatus(`✅ "${title}" removed.`); fetchEbooks(); handleSelectEbook(null); }
  };

  const handleEbookImageUrlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEbookStatus("Uploading cover...");
    const fileExt = file.name.split('.').pop();
    const fileName = `ebook_cover_${Math.random().toString(36).substring(2, 11)}_${Date.now()}.${fileExt}`;
    const filePath = `ebooks/covers/${fileName}`;
    const { error } = await supabase.storage.from("products_media").upload(filePath, file);
    if (error) { handleDatabaseError(error, setEbookStatus); return; }
    const { data: publicUrlData } = supabase.storage.from("products_media").getPublicUrl(filePath);
    setEbookImageUrl(publicUrlData.publicUrl);
    setEbookStatus(`✅ Cover uploaded: ${file.name}`);
  };

  const handleEbookFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEbookStatus("Uploading eBook file...");
    const fileExt = file.name.split('.').pop();
    const fileName = `ebook_file_${Math.random().toString(36).substring(2, 11)}_${Date.now()}.${fileExt}`;
    const filePath = `ebooks/files/${fileName}`;
    const { error } = await supabase.storage.from("products_media").upload(filePath, file);
    if (error) { handleDatabaseError(error, setEbookStatus); return; }
    const { data: publicUrlData } = supabase.storage.from("products_media").getPublicUrl(filePath);
    setEbookFileUrl(publicUrlData.publicUrl);
    setEbookStatus(`✅ eBook file uploaded: ${file.name}`);
  };

  const handleSelectProduct = (product: Product | null) => {
    setStatus("");
    if (product) {
      setEditingId(product.id);
      setProductName(product.name);
      setProductPrice((product.price_cents / 100).toString());
      setYoutubeId(product.youtube_id || "");
      setMp3Url(product.mp3_preview_url || "");
      setZipUrl(product.zip_file_url || "");
      setImageUrl(product.image_url || "");
      setAudioLength(product.audio_length || "");
      setIsPhysical(product.is_physical || false);
      setProductTracks(product.tracks || []);
      const catArray = product.category ? product.category.split(',').map(c => c.trim()) : ["gothic"];
      setSelectedCategories(catArray);
    } else {
      resetForm();
    }
  };

  const resetForm = () => {
    setYoutubeId(""); setAudioLength(""); setMp3Url(""); setZipUrl(""); setImageUrl("");
    setIsPhysical(false);
    setSelectedCategories(["gothic"]);
    setEditingId(null);
    setProductName("");
    setProductPrice("");
    setProductTracks([]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, fileType: "mp3" | "zip" | "image") => {
    e.preventDefault();
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(`Uploading ${fileType}...`);
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
    const filePath = `products/${fileName}`;
    const { error } = await supabase.storage.from("products_media").upload(filePath, file);
    if (error) { handleDatabaseError(error, setStatus); return; }
    const { data: publicUrlData } = supabase.storage.from("products_media").getPublicUrl(filePath);
    const uploadedUrl = publicUrlData.publicUrl;
    if (fileType === "mp3") setMp3Url(uploadedUrl);
    if (fileType === "zip") {
      setZipUrl(uploadedUrl);
      setPendingZipFile(file);
    }
    if (fileType === "image") setImageUrl(uploadedUrl);
    setStatus(`Successfully uploaded ${file.name}`);
  };

  const handleMultiTrackUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setStatus(`Processing ${files.length} tracks...`);
    const newTracks = [...productTracks];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileExt = file.name.split('.').pop();
      const cleanName = file.name.replace(/\.[^/.]+$/, ""); // Remove extension
      const fileName = `${Math.random().toString(36).substring(2, 11)}_${Date.now()}.${fileExt}`;
      const filePath = `products/tracks/${fileName}`;

      setStatus(`Uploading ${i + 1}/${files.length}: ${file.name}...`);
      
      const { error } = await supabase.storage.from("products_media").upload(filePath, file);
      if (error) {
        console.error("Upload error:", error);
        continue;
      }

      const { data: publicUrlData } = supabase.storage.from("products_media").getPublicUrl(filePath);
      newTracks.push({
        name: cleanName,
        url: publicUrlData.publicUrl
      });
    }

    setProductTracks(newTracks);
    setStatus(`Successfully added ${files.length} tracks to the playlist.`);
  };

  const handleExtractFromZip = async () => {
    let zipData: ArrayBuffer | Blob | null = null;

    if (pendingZipFile) {
      zipData = pendingZipFile;
    } else if (zipUrl) {
      setStatus("Fetching existing ZIP file...");
      try {
        const response = await fetch(zipUrl);
        if (!response.ok) throw new Error("Could not fetch ZIP from URL.");
        zipData = await response.blob();
      } catch (err) {
        setStatus(`Error fetching ZIP: ${(err as Error).message}. Make sure CORS is allowed or try re-uploading the ZIP.`);
        return;
      }
    }

    if (!zipData) {
      setStatus("No ZIP file found to extract from.");
      return;
    }

    setStatus("✨ Unzipping and scanning for tracks...");
    const zip = new JSZip();
    const contents = await zip.loadAsync(zipData);
    const audioFiles = Object.keys(contents.files).filter(name => name.toLowerCase().endsWith(".mp3") && !name.startsWith("__MACOSX"));

    if (audioFiles.length === 0) {
      setStatus("No MP3 files found in the ZIP.");
      return;
    }

    setStatus(`Found ${audioFiles.length} tracks. Starting magic extraction...`);
    const newTracks = [...productTracks];

    for (let i = 0; i < audioFiles.length; i++) {
      const fileName = audioFiles[i];
      const fileData = await contents.files[fileName].async("blob");
      
      // Clean up name: remove path and extension
      const baseName = fileName.split('/').pop() || fileName;
      const cleanName = baseName.replace(/\.[^/.]+$/, "");

      const storeName = `${Math.random().toString(36).substring(2, 11)}_${Date.now()}.mp3`;
      const filePath = `products/tracks/${storeName}`;

      setStatus(`Uploading (${i + 1}/${audioFiles.length}): ${cleanName}...`);

      const { error } = await supabase.storage.from("products_media").upload(filePath, fileData);
      if (error) {
        console.error("Upload error:", error);
        continue;
      }

      const { data: publicUrlData } = supabase.storage.from("products_media").getPublicUrl(filePath);
      newTracks.push({
        name: cleanName,
        url: publicUrlData.publicUrl
      });
    }

    setProductTracks(newTracks);
    setStatus(`✅ Successfully extracted ${audioFiles.length} tracks into the playlist!`);
  };

  const handleScanLocalZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const inputElement = e.target;
    if (!file) return;
    
    if (!manualBaseUrl) {
      alert("Please enter a Base URL first so I know where the tracks will be hosted.");
      inputElement.value = "";
      return;
    }

    try {
      setStatus("🔍 Scanning ZIP for filenames...");
      const zip = new JSZip();
      const contents = await zip.loadAsync(file);
      const audioFiles = Object.keys(contents.files)
        .filter(name => name.toLowerCase().endsWith(".mp3") && !name.startsWith("__MACOSX"))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

      if (audioFiles.length === 0) {
        setStatus("❌ No MP3 files found in the ZIP.");
        inputElement.value = "";
        return;
      }

      let formattedBaseUrl = manualBaseUrl.trim();
      if (!/^https?:\/\//i.test(formattedBaseUrl)) {
        formattedBaseUrl = `https://${formattedBaseUrl}`;
      }
      const baseUrl = formattedBaseUrl.endsWith("/") ? formattedBaseUrl : `${formattedBaseUrl}/`;
      const safeBaseUrl = encodeURI(baseUrl);

      const newTracks = audioFiles.map(fileName => {
        const baseName = fileName.split('/').pop() || fileName;
        const cleanName = baseName.replace(/\.[^/.]+$/, "").replace(/_/g, " ");
        return {
          name: cleanName,
          url: `${safeBaseUrl}${encodeURIComponent(baseName)}`
        };
      });

      setProductTracks([...productTracks, ...newTracks]);
      setStatus(`✅ Generated ${newTracks.length} tracks pointing to your external host.`);
    } catch (err) {
      console.error(err);
      setStatus(`❌ Error reading ZIP: ${(err as Error).message}. Make sure it is a valid ZIP file.`);
    } finally {
      inputElement.value = "";
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("Validating product details...");
    
    // 1. Basic Validation
    const priceNum = Number(productPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      setStatus("❌ Invalid price. Please enter a positive number.");
      return;
    }

    if (isPhysical && !imageUrl) {
      setStatus("❌ For physical products, an image/artwork upload is recommended.");
      return;
    }

    setStatus("Saving product to database...");
    const normalizedProductName = normalizeTitleCase(productName.trim());
    const normalizedTracks = productTracks.map(t => ({
      ...t,
      name: normalizeTitleCase(t.name)
    }));

    const payload = { 
      name: normalizedProductName, 
      price_cents: Math.round(priceNum * 100), 
      youtube_id: youtubeId || null, 
      audio_length: audioLength || null, 
      mp3_preview_url: mp3Url || null, 
      zip_file_url: zipUrl || null, 
      image_url: imageUrl || null,
      is_physical: isPhysical,
      category: selectedCategories.join(","),
      tracks: normalizedTracks
    };

    if (editingId) {
      const { error } = await supabase.from('products').update(payload).eq("id", editingId);
      if (error) {
        handleDatabaseError(error, setStatus);
      } else { 
        setStatus(`✅ Product "${productName}" updated successfully!`); 
        fetchProducts(); 
        resetForm(); 
      }
    } else {
      const { error } = await supabase.from('products').insert([payload]);
      if (error) {
        handleDatabaseError(error, setStatus);
      } else { 
        setStatus(`✅ Product "${productName}" created successfully!`); 
        fetchProducts(); 
        resetForm(); 
      }
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete "${name}"? This action cannot be undone.`)) return;
    setStatus(`Deleting "${name}"...`);
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) {
      handleDatabaseError(error, setStatus);
    } else {
      setStatus(`✅ "${name}" has been removed from the sanctuary.`);
      fetchProducts();
      handleSelectProduct(null);
    }
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setVideoStatus("Saving video...");
    setVideoLoading(true);
    const videoId = extractYouTubeId(videoUrl);
    if (!videoId) {
      setVideoStatus("❌ Could not extract a YouTube video ID. Please check the link.");
      setVideoLoading(false);
      return;
    }
    const { error } = await supabase.from("featured_videos").insert([{ title: videoTitle, youtube_url: videoUrl, sort_order: videos.length }]);
    if (error) setVideoStatus(`❌ Failed to save: ${error.message}`);
    else { setVideoStatus(`✅ "${videoTitle}" added to Featured Visuals!`); setVideoTitle(""); setVideoUrl(""); fetchVideos(); }
    setVideoLoading(false);
  };

  const handleDeleteVideo = async (id: number, title: string) => {
    if (!confirm(`Remove "${title}" from Featured Visuals?`)) return;
    const { error } = await supabase.from("featured_videos").delete().eq("id", id);
    if (error) setVideoStatus(`❌ Failed to delete: ${error.message}`);
    else { setVideoStatus(`Removed "${title}".`); fetchVideos(); }
  };

  const handleDeleteSubscriber = async (id: number, email: string) => {
    if (!confirm(`Remove "${email}" from the subscriber list?`)) return;
    const { error } = await supabase.from("subscribers").delete().eq("id", id);
    if (error) alert(`Failed to delete: ${error.message}`);
    else fetchSubscribers();
  };

  const handleSelectBook = (book: Book | null) => {
    setBookStatus("");
    if (book) {
      setBookEditingId(book.id);
      setBookTitle(book.title);
      setBookAuthor(book.author);
      setBookDescription(book.description || "");
      setBookShopUrl(book.bookshop_url);
      setBookImageUrl(book.image_url || "");
      setBookCategory(book.category || "");
      setIsBookFeatured(book.is_featured);
    } else {
      resetBookForm();
    }
  };

  const resetBookForm = () => {
    setBookEditingId(null);
    setBookTitle("");
    setBookAuthor("");
    setBookDescription("");
    setBookShopUrl("");
    setBookImageUrl("");
    setBookCategory("");
    setIsBookFeatured(false);
    setBookStatus("");
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookStatus("Saving book...");
    const payload = {
      title: bookTitle,
      author: bookAuthor,
      description: bookDescription || null,
      bookshop_url: bookShopUrl,
      image_url: bookImageUrl || null,
      category: bookCategory || null,
      is_featured: isBookFeatured,
      sort_order: books.length
    };

    if (bookEditingId) {
      const { error } = await supabase.from("books").update(payload).eq("id", bookEditingId);
      if (error) setBookStatus(`❌ Error: ${error.message}`);
      else { setBookStatus("✅ Book updated!"); fetchBooks(); resetBookForm(); }
    } else {
      const { error } = await supabase.from("books").insert([payload]);
      if (error) setBookStatus(`❌ Error: ${error.message}`);
      else { setBookStatus("✅ Book added!"); fetchBooks(); resetBookForm(); }
    }
  };

  const handleDeleteBook = async (id: number, title: string) => {
    if (!confirm(`Delete "${title}"?`)) return;
    const { error } = await supabase.from("books").delete().eq("id", id);
    if (error) setBookStatus(`❌ Error: ${error.message}`);
    else { setBookStatus(`✅ "${title}" removed.`); fetchBooks(); handleSelectBook(null); }
  };

  const handleBookImageUrlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBookStatus("Uploading cover...");
    const fileExt = file.name.split('.').pop();
    const fileName = `book_${Math.random().toString(36).substring(2, 11)}_${Date.now()}.${fileExt}`;
    const filePath = `books/${fileName}`;
    const { error } = await supabase.storage.from("products_media").upload(filePath, file);
    if (error) { setBookStatus(`❌ Upload failed: ${error.message}`); return; }
    const { data: publicUrlData } = supabase.storage.from("products_media").getPublicUrl(filePath);
    setBookImageUrl(publicUrlData.publicUrl);
    setBookStatus(`✅ Cover uploaded: ${file.name}`);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true); setAuthError("");
    const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
    if (error) setAuthError(error.message);
    setAuthLoading(false);
  };

  const handleLogout = async () => { await supabase.auth.signOut(); };
  const previewId = videoUrl ? extractYouTubeId(videoUrl) : null;

  const filteredPurchases = purchases.filter(p => {
    const matchesSearch = 
      p.product_name.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
      p.customer_email.toLowerCase().includes(purchaseSearch.toLowerCase()) ||
      (p.customer_name && p.customer_name.toLowerCase().includes(purchaseSearch.toLowerCase()));
    
    const matchesFilter = 
      purchaseFilter === "all" ||
      (purchaseFilter === "physical" && p.is_physical) ||
      (purchaseFilter === "digital" && !p.is_physical);
      
    return matchesSearch && matchesFilter;
  });

  const inputStyle: React.CSSProperties = { 
    width: "100%", 
    padding: largeText ? "0.8rem" : "0.5rem", 
    background: "#111", 
    color: "#fff", 
    border: "1px solid var(--border-color)",
    fontSize: largeText ? "1.15rem" : "0.95rem"
  };

  if (!session) {
    return (
      <div className="admin-container" style={{ padding: "4rem", maxWidth: "500px", margin: "0 auto", fontFamily: "var(--font-heading)", color: "var(--text-color)" }}>
        {largeText && (
          <style dangerouslySetInnerHTML={{ __html: `
            .admin-container h2 { font-size: 2.4rem !important; margin-bottom: 1rem !important; }
            .admin-container h3 { font-size: 1.9rem !important; margin-bottom: 1.2rem !important; }
            .admin-container p, .admin-container label, .admin-container button, .admin-container input, .admin-container select, .admin-container textarea { font-size: 1.25rem !important; line-height: 1.6 !important; }
            .admin-container td, .admin-container th { font-size: 1.15rem !important; padding: 1.2rem !important; }
            .admin-container span { font-size: 1.1rem !important; }
            .admin-container code { font-size: 1.1rem !important; }
            .admin-container .btn-action { font-size: 1.25rem !important; padding: 1rem 2rem !important; }
            .admin-container input[type="file"] { font-size: 1.1rem !important; }
          ` }} />
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
          <a href="/" style={{ display: "inline-block", color: "var(--accent-color)", textDecoration: "none", fontFamily: "var(--font-body)", fontStyle: "italic" }}>← Return to Storefront</a>
          <button 
            type="button"
            onClick={() => setLargeText(!largeText)} 
            style={{ 
              background: "transparent", 
              color: "var(--accent-color)", 
              border: "1px solid var(--accent-color)", 
              padding: "0.4rem 1rem", 
              cursor: "pointer", 
              fontFamily: "var(--font-heading)"
            }}
          >
            {largeText ? "👁️ Standard Text" : "👁️ Larger Text"}
          </button>
        </div>
        <div style={{ background: "var(--card-bg)", padding: "2rem", border: "1px solid var(--border-color)", boxShadow: "0 10px 30px rgba(0,0,0,0.8)" }}>
          <h2 style={{ marginBottom: "1rem" }}>Admin Login</h2>
          <form onSubmit={handleAuth} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Email</label>
              <input type="email" required value={authEmail} onChange={e => setAuthEmail(e.target.value)} style={{ ...inputStyle, padding: "0.8rem" }} />
            </div>
            <div>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Password</label>
              <input type="password" required value={authPassword} onChange={e => setAuthPassword(e.target.value)} style={{ ...inputStyle, padding: "0.8rem" }} />
            </div>
            {authError && <p style={{ color: "var(--accent-hover)", fontStyle: "italic", fontSize: "0.9rem", fontFamily: "var(--font-body)" }}>{authError}</p>}
            <button type="submit" disabled={authLoading} className="btn-action" style={{ marginTop: "1rem", padding: "0.8rem" }}>
              {authLoading ? "Authenticating..." : "Sign In to CMS"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-container" style={{ padding: "4rem", maxWidth: largeText ? "1050px" : "800px", margin: "0 auto", fontFamily: "var(--font-heading)", color: "var(--text-color)" }}>
      {largeText && (
        <style dangerouslySetInnerHTML={{ __html: `
          .admin-container h2 { font-size: 2.4rem !important; margin-bottom: 1rem !important; }
          .admin-container h3 { font-size: 1.9rem !important; margin-bottom: 1.2rem !important; }
          .admin-container p, .admin-container label, .admin-container button, .admin-container input, .admin-container select, .admin-container textarea { font-size: 1.25rem !important; line-height: 1.6 !important; }
          .admin-container td, .admin-container th { font-size: 1.15rem !important; padding: 1.2rem !important; }
          .admin-container span { font-size: 1.1rem !important; }
          .admin-container code { font-size: 1.1rem !important; }
          .admin-container .btn-action { font-size: 1.25rem !important; padding: 1rem 2rem !important; }
          .admin-container input[type="file"] { font-size: 1.1rem !important; }
        ` }} />
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <a href="/" style={{ display: "inline-block", color: "var(--accent-color)", textDecoration: "none", fontFamily: "var(--font-body)", fontStyle: "italic" }}>← Return to Storefront</a>
        <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
          <button 
            type="button"
            onClick={() => setLargeText(!largeText)} 
            style={{ 
              background: "transparent", 
              color: "var(--accent-color)", 
              border: "1px solid var(--accent-color)", 
              padding: "0.4rem 1rem", 
              cursor: "pointer", 
              fontFamily: "var(--font-heading)"
            }}
          >
            {largeText ? "👁️ Standard Text" : "👁️ Larger Text"}
          </button>
          <button onClick={handleLogout} style={{ background: "transparent", color: "var(--text-color)", border: "1px solid #444", padding: "0.4rem 1rem", cursor: "pointer", fontFamily: "var(--font-heading)" }}>Sign Out</button>
        </div>
      </div>

      <h2>Craven Calm — Content Management System</h2>
      <p style={{ fontFamily: "var(--font-body)", color: "var(--accent-color)" }}>Manage products, upload files, and curate Featured Visuals.</p>

      {/* ─── PRODUCTS ─── */}
      <div style={{ background: "#0a0a0c", padding: "1.5rem", border: "1px solid #333", marginTop: "2rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <h3 style={{ margin: 0 }}>Existing Sanctuary Items</h3>
          <button onClick={() => handleSelectProduct(null)} style={{ background: editingId === null ? "var(--accent-color)" : "#222", color: editingId === null ? "#000" : "#fff", border: "1px solid #444", padding: "0.4rem 1rem", cursor: "pointer", fontSize: "0.8rem", fontWeight: "bold" }}>+ ADD NEW PRODUCT</button>
        </div>

        {loading ? (
          <p style={{ fontStyle: "italic", fontSize: "0.9rem" }}>Loading products...</p>
        ) : products.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            {["Music Releases", "Artwork", "Guided Sessions", "Uncategorized"].map(groupName => {
              const groupProducts = products.filter(p => {
                const cats = p.category?.split(',').map(c => c.trim()) || [];
                if (groupName === "Uncategorized") return cats.length === 0 || cats[0] === "";
                return CATEGORIES.filter(c => c.group === groupName).some(c => cats.includes(c.id));
              });

              if (groupProducts.length === 0) return null;

              return (
                <div key={groupName}>
                  <p style={{ fontSize: "0.7rem", color: "var(--accent-color)", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: "0.75rem", fontWeight: "bold", borderBottom: "1px solid #222", paddingBottom: "0.3rem" }}>{groupName}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                    {groupProducts.map(p => (
                      <button 
                        key={p.id} 
                        onClick={() => handleSelectProduct(p)} 
                        style={{ 
                          background: editingId === p.id ? "var(--accent-color)" : "transparent", 
                          color: editingId === p.id ? "#000" : "var(--accent-color)", 
                          border: `1px solid ${editingId === p.id ? "var(--accent-color)" : "#444"}`, 
                          padding: "0.4rem 1rem", 
                          cursor: "pointer",
                          fontSize: "0.85rem",
                          transition: "all 0.2s"
                        }}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : <p style={{ fontStyle: "italic", fontSize: "0.9rem" }}>No products yet.</p>}
      </div>

      <div style={{ background: "var(--card-bg)", padding: "2rem", border: "1px solid var(--border-color)", marginTop: "2rem" }}>
        <h3 style={{ marginBottom: "1.5rem", borderBottom: "1px solid #333", paddingBottom: "0.5rem" }}>{editingId ? `Editing: ${productName}` : "Create New Product"}</h3>
        <form onSubmit={handleSaveProduct} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <div><label style={{ display: "block", marginBottom: "0.5rem" }}>Product Name</label><input required value={productName} onChange={e => setProductName(e.target.value)} style={inputStyle} /></div>
          <div><label style={{ display: "block", marginBottom: "0.5rem" }}>Price (USD)</label><input required type="number" step="0.01" value={productPrice} onChange={e => setProductPrice(e.target.value)} style={inputStyle} /></div>
          <div><label style={{ display: "block", marginBottom: "0.5rem" }}>Audio Length (e.g. 60 Minutes)</label><input value={audioLength} onChange={e => setAudioLength(e.target.value)} placeholder="e.g. 1 Hour 15 Minutes" style={inputStyle} /></div>
          <div><label style={{ display: "block", marginBottom: "0.5rem" }}>YouTube Embed ID (Optional)</label><input value={youtubeId} onChange={e => setYoutubeId(e.target.value)} placeholder="e.g. dQw4w9WgXcQ" style={inputStyle} /></div>
          <div style={{ padding: "1rem", background: "#0a0a0c", border: "1px dashed #333" }}>
            <label style={{ display: "block", marginBottom: "0.5rem" }}>Upload Album Artwork {imageUrl && "- Current File Active"}</label>
            <input type="file" accept="image/*" onChange={e => handleFileUpload(e, "image")} style={{ color: "var(--accent-color)", width: "100%" }} />
            {imageUrl && <p style={{ color: "#4caf50", fontSize: "0.8rem", marginTop: "0.5rem" }}>{editingId ? "Image is set. Upload a new one to overwrite." : "Image ready!"}</p>}
          </div>
          <div style={{ padding: "1rem", background: "#0a0a0c", border: "1px dashed #333" }}>
            <label style={{ display: "block", marginBottom: "0.5rem" }}>Upload MP3 Preview {mp3Url && "- Current File Active"}</label>
            <input type="file" accept=".mp3" onChange={e => handleFileUpload(e, "mp3")} style={{ color: "var(--accent-color)", width: "100%" }} />
            {mp3Url && <p style={{ color: "#4caf50", fontSize: "0.8rem", marginTop: "0.5rem" }}>{editingId ? "MP3 is set. Upload a new one to overwrite." : "MP3 ready!"}</p>}
          </div>
          <div style={{ padding: "1rem", background: "#0a0a0c", border: "1px dashed #333" }}>
            <label style={{ display: "block", marginBottom: "0.5rem" }}>High-Res ZIP / Google Drive Link {zipUrl && "- Current Link Active"}</label>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <input type="url" placeholder="Paste Google Drive or external link here..." value={zipUrl} onChange={e => setZipUrl(e.target.value)} style={inputStyle} />
              <div style={{ borderTop: "1px solid #333", paddingTop: "1rem" }}>
                <p style={{ margin: "0 0 0.5rem 0", fontSize: "0.8rem", color: "var(--accent-color)" }}>Or Upload ZIP File to Supabase:</p>
                <input type="file" accept=".zip" onChange={e => handleFileUpload(e, "zip")} style={{ color: "var(--accent-color)", width: "100%" }} />
              </div>
            </div>
            {zipUrl && <p style={{ color: "#4caf50", fontSize: "0.8rem", marginTop: "0.5rem", wordBreak: "break-all" }}>{editingId ? "File/Link is set." : "File/Link ready!"} <br/><span style={{opacity: 0.7}}>{zipUrl}</span></p>}
          </div>

          {/* PLAYLIST MANAGER */}
          {!isPhysical && (
            <div style={{ padding: "1.5rem", background: "#0a0a0c", border: "1px solid #333", borderRadius: "4px" }}>
              <label style={{ display: "block", marginBottom: "1rem", fontWeight: "bold", borderBottom: "1px solid #333", paddingBottom: "0.5rem", color: "var(--accent-color)" }}>Album Playlist Manager</label>
              
              <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", borderBottom: "1px solid #222", paddingBottom: "1rem" }}>
                <button type="button" onClick={() => setHostingMode("supabase")} style={{ flex: 1, padding: "0.6rem", background: hostingMode === "supabase" ? "var(--accent-color)" : "transparent", color: hostingMode === "supabase" ? "#000" : "var(--text-color)", border: "1px solid var(--accent-color)", cursor: "pointer", fontSize: "0.8rem", fontWeight: "bold" }}>Supabase Hosting (Upload)</button>
                <button type="button" onClick={() => setHostingMode("external")} style={{ flex: 1, padding: "0.6rem", background: hostingMode === "external" ? "var(--accent-color)" : "transparent", color: hostingMode === "external" ? "#000" : "var(--text-color)", border: "1px solid var(--accent-color)", cursor: "pointer", fontSize: "0.8rem", fontWeight: "bold" }}>External Hosting (FTP/Own Site)</button>
              </div>
              
              {hostingMode === "supabase" ? (
                <>
                  <div style={{ marginBottom: "1.5rem" }}>
                    <p style={{ fontSize: "0.85rem", opacity: 0.7, marginBottom: "1rem" }}>Upload multiple MP3s. Filenames will automatically become track titles.</p>
                    <div style={{ position: "relative", padding: "2rem", border: "2px dashed #444", textAlign: "center", cursor: "pointer", transition: "border-color 0.2s" }} onMouseOver={e => e.currentTarget.style.borderColor = "var(--accent-color)"} onMouseOut={e => e.currentTarget.style.borderColor = "#444"}>
                      <input 
                        type="file" 
                        multiple 
                        accept=".mp3" 
                        onChange={handleMultiTrackUpload} 
                        style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }} 
                      />
                      <p style={{ margin: 0, color: "var(--accent-color)" }}>Click or Drag MP3s here to add to playlist</p>
                    </div>
                  </div>

                  {(zipUrl || pendingZipFile) && (
                    <div style={{ marginBottom: "1.5rem", padding: "1rem", background: "rgba(227, 169, 104, 0.05)", border: "1px solid var(--accent-color)", borderRadius: "4px" }}>
                      <p style={{ fontSize: "0.85rem", color: "var(--accent-color)", fontWeight: "bold", marginBottom: "0.5rem" }}>📦 ZIP File Detected</p>
                      <p style={{ fontSize: "0.8rem", opacity: 0.8, marginBottom: "1rem" }}>Would you like to automatically extract and upload all tracks from this ZIP into the playlist?</p>
                      <button 
                        type="button" 
                        onClick={handleExtractFromZip}
                        className="btn-action"
                        style={{ background: "var(--accent-color)", color: "#000", padding: "0.5rem 1rem", fontSize: "0.8rem", width: "auto" }}
                      >
                        ✨ Magic Sync: Auto-Extract Tracks
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ marginBottom: "1.5rem", padding: "1rem", background: "rgba(255,255,255,0.03)", border: "1px solid #333" }}>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Base URL (e.g., https://yourdomain.com/music/album/)</label>
                  <input 
                    placeholder="https://..." 
                    value={manualBaseUrl} 
                    onChange={e => setManualBaseUrl(e.target.value)} 
                    style={{ ...inputStyle, marginBottom: "1rem" }} 
                  />
                  <p style={{ fontSize: "0.8rem", opacity: 0.7, marginBottom: "1rem" }}>Upload your folder of MP3s to your FTP first, then scan your local ZIP below to build the links.</p>
                  <div style={{ position: "relative", padding: "1rem", border: "1px dashed #555", textAlign: "center" }}>
                    <input 
                      type="file" 
                      accept=".zip" 
                      onChange={handleScanLocalZip}
                      style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }} 
                    />
                    <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--accent-color)" }}>🔍 Scan Local ZIP for Filenames</p>
                  </div>
                </div>
              )}

              {productTracks.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <p style={{ fontSize: "0.8rem", fontWeight: "bold", margin: 0 }}>Playlist Preview ({productTracks.length} tracks):</p>
                    <button 
                      type="button" 
                      onClick={() => {
                        if (confirm("Are you sure you want to clear all tracks from this playlist?")) {
                          setProductTracks([]);
                        }
                      }}
                      style={{ background: "transparent", color: "#f44336", border: "1px solid #f44336", fontSize: "0.75rem", padding: "0.2rem 0.5rem", cursor: "pointer", borderRadius: "3px" }}
                    >
                      Clear All Tracks
                    </button>
                  </div>
                  {productTracks.map((track, idx) => (
                    <div key={idx} style={{ display: "flex", alignItems: "center", gap: "1rem", background: "#111", padding: "0.6rem 1rem", border: "1px solid #222" }}>
                      <span style={{ fontSize: "0.8rem", opacity: 0.5 }}>{idx + 1}</span>
                      <input 
                        value={track.name} 
                        onChange={(e) => {
                          const updated = [...productTracks];
                          updated[idx].name = e.target.value;
                          setProductTracks(updated);
                        }}
                        style={{ background: "transparent", border: "none", borderBottom: "1px solid #333", color: "#fff", fontSize: "0.9rem", flex: 1, padding: "0.2rem" }}
                      />
                      <button 
                        type="button"
                        onClick={() => setProductTracks(productTracks.filter((_, i) => i !== idx))}
                        style={{ background: "transparent", color: "#f44336", border: "none", fontSize: "1.2rem", cursor: "pointer", padding: "0 0.5rem" }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <p style={{ fontSize: "0.75rem", color: "#666", marginTop: "0.5rem", fontStyle: "italic" }}>You can edit track names directly above.</p>
                </div>
              )}
            </div>
          )}

          <div style={{ padding: "1.5rem", background: "var(--card-bg)", border: "1px solid #333" }}>
            <label style={{ display: "block", marginBottom: "1rem", fontWeight: "bold", borderBottom: "1px solid #333", paddingBottom: "0.5rem" }}>Product Categories</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem" }}>
              {["Music Releases", "Artwork", "Guided Sessions"].map(group => (
                <div key={group} style={{ marginBottom: "1rem" }}>
                  <p style={{ fontSize: "0.75rem", color: "var(--accent-color)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "0.5rem", fontWeight: "bold" }}>{group}</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {CATEGORIES.filter(c => c.group === group).map(cat => (
                      <label key={cat.id} style={{ display: "flex", alignItems: "center", gap: "0.8rem", cursor: "pointer", fontSize: "0.9rem" }}>
                        <input 
                          type="checkbox" 
                          checked={selectedCategories.includes(cat.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCategories([...selectedCategories, cat.id]);
                            } else {
                              setSelectedCategories(selectedCategories.filter(c => c !== cat.id));
                            }
                          }}
                          style={{ width: "16px", height: "16px", cursor: "pointer" }}
                        />
                        {cat.label}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p style={{ fontSize: "0.8rem", color: "#888", marginTop: "1rem", fontStyle: "italic" }}>A release can belong to multiple categories.</p>
          </div>

          <div style={{ padding: "1.5rem", background: isPhysical ? "#121216" : "#0d0d0f", border: `1px solid ${isPhysical ? "var(--accent-color)" : "#333"}`, transition: "all 0.3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
              <input type="checkbox" id="isPhysical" checked={isPhysical} onChange={e => setIsPhysical(e.target.checked)} style={{ width: "20px", height: "20px", cursor: "pointer" }} />
              <label htmlFor="isPhysical" style={{ fontSize: "1.1rem", fontWeight: "bold", cursor: "pointer", color: isPhysical ? "var(--accent-color)" : "inherit" }}>
                Physical Product (Manual Fulfillment)
              </label>
            </div>
            {isPhysical && (
              <p style={{ fontSize: "0.85rem", color: "#888", marginTop: "1rem", borderTop: "1px solid #333", paddingTop: "1rem" }}>
                Stripe will collect shipping addresses for this item. You will receive an email upon purchase to fulfill it manually.
              </p>
            )}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginTop: "1rem" }}>
            <button type="submit" className="btn-action">{editingId ? "Update Product" : "Save New Product"}</button>
            {editingId && (
              <>
                <button type="button" onClick={() => handleSelectProduct(null)} style={{ background: "transparent", color: "#888", border: "1px solid #444", padding: "0.8rem 1.5rem", cursor: "pointer", fontFamily: "var(--font-heading)", textTransform: "uppercase", fontSize: "0.9rem" }}>Cancel Edit</button>
                <button 
                  type="button" 
                  onClick={() => handleDeleteProduct(editingId, productName)} 
                  style={{ background: "transparent", color: "#f44336", border: "1px solid #f44336", padding: "0.8rem 1.5rem", cursor: "pointer", fontFamily: "var(--font-heading)", textTransform: "uppercase", fontSize: "0.9rem", marginLeft: "auto" }}
                >
                  Delete Product
                </button>
              </>
            )}
          </div>
          {status && <p style={{ color: "var(--accent-hover)", fontStyle: "italic", fontFamily: "var(--font-body)", marginTop: "1rem" }}>{status}</p>}
        </form>
      </div>

      {/* ─── FEATURED VIDEOS ─── */}
      <div style={{ marginTop: "4rem", borderTop: "2px solid var(--border-color)", paddingTop: "2.5rem" }}>
        <h2 style={{ marginBottom: "0.5rem" }}>📺 Featured Visuals</h2>
        <p style={{ fontFamily: "var(--font-body)", color: "var(--text-color)", opacity: 0.7, marginBottom: "1.5rem", fontSize: "0.95rem" }}>
          Paste any YouTube URL. Videos appear on the home page Featured Visuals section in the order listed below.
        </p>

        {/* Add video form */}
        <div style={{ background: "var(--card-bg)", padding: "2rem", border: "1px solid var(--border-color)" }}>
          <h3 style={{ marginBottom: "1.5rem", borderBottom: "1px solid #333", paddingBottom: "0.5rem" }}>Add a Video</h3>
          <form onSubmit={handleSaveVideo} style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
            <div>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Video Title</label>
              <input required value={videoTitle} onChange={e => setVideoTitle(e.target.value)} placeholder="e.g. Candlelit Reprieve — Official Visual" style={inputStyle} />
            </div>
            <div>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>YouTube URL</label>
              <input required value={videoUrl} onChange={e => setVideoUrl(e.target.value)} placeholder="e.g. https://www.youtube.com/watch?v=YPAsG5iXafE" style={inputStyle} />
              {videoUrl && !previewId && <p style={{ color: "#f44336", fontSize: "0.8rem", marginTop: "0.4rem" }}>⚠️ Could not detect a valid YouTube video ID — check the URL.</p>}
              {previewId && <p style={{ color: "#4caf50", fontSize: "0.8rem", marginTop: "0.4rem" }}>✅ Video ID detected: <code style={{ background: "#0a0a0c", padding: "0.1rem 0.4rem" }}>{previewId}</code></p>}
            </div>
            {/* Live preview */}
            {previewId && (
              <div style={{ background: "#0a0a0c", padding: "1rem", border: "1px dashed #333" }}>
                <p style={{ fontSize: "0.8rem", color: "var(--accent-color)", marginBottom: "0.75rem", fontStyle: "italic" }}>Preview:</p>
                <iframe width="100%" height="280" src={`https://www.youtube.com/embed/${previewId}?controls=1&showinfo=0&rel=0`} title={videoTitle} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen style={{ border: "none" }} />
              </div>
            )}
            <button type="submit" className="btn-action" disabled={videoLoading || !previewId || !videoTitle}>
              {videoLoading ? "Saving..." : "Add to Featured Visuals"}
            </button>
            {videoStatus && <p style={{ fontFamily: "var(--font-body)", fontStyle: "italic", color: "var(--accent-hover)" }}>{videoStatus}</p>}
          </form>
        </div>

        {/* Current videos list */}
        {videos.length > 0 && (
          <div style={{ background: "#0a0a0c", padding: "1.5rem", border: "1px solid #333", marginTop: "1.5rem" }}>
            <h3 style={{ marginBottom: "1rem" }}>Current Featured Visuals ({videos.length})</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {videos.map(v => (
                <div key={v.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#111", padding: "0.75rem 1rem", border: "1px solid #333" }}>
                  <div>
                    <p style={{ margin: 0, fontFamily: "var(--font-heading)", fontSize: "0.9rem" }}>{v.title}</p>
                    <p style={{ margin: 0, fontSize: "0.75rem", color: "#888", fontFamily: "var(--font-body)", marginTop: "0.2rem" }}>{v.youtube_url}</p>
                  </div>
                  <button onClick={() => handleDeleteVideo(v.id, v.title)} style={{ background: "transparent", color: "#f44336", border: "1px solid #f44336", padding: "0.3rem 0.8rem", cursor: "pointer", fontFamily: "var(--font-heading)", fontSize: "0.8rem", flexShrink: 0, marginLeft: "1rem" }}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ─── BOOKS ─── */}
      <div id="books-cms" style={{ marginTop: "4rem", borderTop: "2px solid var(--border-color)", paddingTop: "2.5rem" }}>
        <h2 style={{ marginBottom: "0.5rem" }}>📚 Volumes of the Library</h2>
        <p style={{ fontFamily: "var(--font-body)", color: "var(--accent-color)", opacity: 0.8, marginBottom: "0.5rem", fontSize: "0.95rem", fontStyle: "italic" }}>
          Looking for digital downloads? Manage digital eBooks in the section directly below.
        </p>
        <p style={{ fontFamily: "var(--font-body)", color: "var(--text-color)", opacity: 0.7, marginBottom: "1.5rem", fontSize: "0.95rem" }}>
          Feature books from Bookshop.org. Books appear on the "Books" page and featured ones on the home page.
        </p>

        <div style={{ background: "#0a0a0c", padding: "1.5rem", border: "1px solid #333", marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
            <h3 style={{ margin: 0 }}>Current Catalog</h3>
            <button onClick={() => handleSelectBook(null)} style={{ background: bookEditingId === null ? "var(--accent-color)" : "#222", color: bookEditingId === null ? "#000" : "#fff", border: "1px solid #444", padding: "0.4rem 1rem", cursor: "pointer", fontSize: "0.8rem", fontWeight: "bold" }}>+ ADD NEW BOOK</button>
          </div>
          
          {bookLoading ? <p>Loading library...</p> : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {books.map(b => (
                <button 
                  key={b.id} 
                  onClick={() => handleSelectBook(b)}
                  style={{ 
                    background: bookEditingId === b.id ? "var(--accent-color)" : "transparent", 
                    color: bookEditingId === b.id ? "#000" : "var(--accent-color)", 
                    border: `1px solid ${bookEditingId === b.id ? "var(--accent-color)" : "#444"}`, 
                    padding: "0.4rem 1rem", 
                    cursor: "pointer",
                    fontSize: "0.85rem"
                  }}
                >
                  {b.title} {b.is_featured && "⭐"}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ background: "var(--card-bg)", padding: "2rem", border: "1px solid var(--border-color)" }}>
          <h3 style={{ marginBottom: "1.5rem", borderBottom: "1px solid #333", paddingBottom: "0.5rem" }}>{bookEditingId ? `Edit: ${bookTitle}` : "Feature a New Book"}</h3>
          <form onSubmit={handleSaveBook} style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>Title</label>
                <input required value={bookTitle} onChange={e => setBookTitle(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>Author</label>
                <input required value={bookAuthor} onChange={e => setBookAuthor(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
              </div>
            </div>
            
            <div>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Bookshop.org Affiliate URL</label>
              <input required type="url" value={bookShopUrl} onChange={e => setBookShopUrl(e.target.value)} placeholder="https://bookshop.org/a/..." style={{ ...inputStyle, width: "100%" }} />
            </div>

            <div>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Description (Optional)</label>
              <textarea value={bookDescription} onChange={e => setBookDescription(e.target.value)} rows={3} style={{ ...inputStyle, width: "100%", fontFamily: "var(--font-body)", resize: "vertical" }} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>Category</label>
                <select required value={bookCategory} onChange={e => setBookCategory(e.target.value as any)} style={{ ...inputStyle, width: "100%" }}>
                  <option value="">Select Category</option>
                  <option value="Horror">Horror</option>
                  <option value="Meditation">Meditation</option>
                  <option value="Mystery">Mystery</option>
                  <option value="Western">Western</option>
                </select>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", paddingTop: "1.8rem" }}>
                <input type="checkbox" id="isBookFeatured" checked={isBookFeatured} onChange={e => setIsBookFeatured(e.target.checked)} style={{ width: "20px", height: "20px", cursor: "pointer" }} />
                <label htmlFor="isBookFeatured" style={{ cursor: "pointer", fontWeight: "bold", color: isBookFeatured ? "var(--accent-color)" : "inherit" }}>Feature on Homepage</label>
              </div>
            </div>

            <div style={{ padding: "1rem", background: "#0a0a0c", border: "1px dashed #333" }}>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Upload Book Cover {bookImageUrl && "— File Active"}</label>
              <input type="file" accept="image/*" onChange={handleBookImageUrlUpload} style={{ color: "var(--accent-color)", width: "100%" }} />
              {bookImageUrl && <img src={bookImageUrl} alt="Preview" style={{ height: "100px", marginTop: "1rem", border: "1px solid #333" }} />}
            </div>

            <div style={{ display: "flex", gap: "1rem" }}>
              <button type="submit" className="btn-action" style={{ flex: 1 }}>{bookEditingId ? "Update Book" : "Add to Library"}</button>
              {bookEditingId && (
                <>
                  <button type="button" onClick={() => handleSelectBook(null)} style={{ background: "transparent", border: "1px solid #444", color: "#888", padding: "0 1.5rem" }}>Cancel</button>
                  <button type="button" onClick={() => handleDeleteBook(bookEditingId, bookTitle)} style={{ background: "transparent", border: "1px solid #f44336", color: "#f44336", padding: "0 1.5rem" }}>Delete</button>
                </>
              )}
            </div>
            {bookStatus && <p style={{ color: "var(--accent-hover)", fontStyle: "italic", textAlign: "center" }}>{bookStatus}</p>}
          </form>
        </div>
      </div>

      {/* ─── EBOOKS ─── */}
      <div id="ebooks-cms" style={{ marginTop: "4rem", borderTop: "2px solid var(--border-color)", paddingTop: "2.5rem" }}>
        <h2 style={{ marginBottom: "0.5rem" }}>📖 Digital eBooks</h2>
        <p style={{ fontFamily: "var(--font-body)", color: "var(--text-color)", opacity: 0.7, marginBottom: "1.5rem", fontSize: "0.95rem" }}>
          Manage digital eBooks (EPUB, PDF, ZIP) sold directly in the shop. Files are uploaded directly to Supabase storage.
        </p>

        <div style={{ background: "#0a0a0c", padding: "1.5rem", border: "1px solid #333", marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
            <h3 style={{ margin: 0 }}>Current eBook Catalog</h3>
            <button onClick={() => handleSelectEbook(null)} style={{ background: ebookEditingId === null ? "var(--accent-color)" : "#222", color: ebookEditingId === null ? "#000" : "#fff", border: "1px solid #444", padding: "0.4rem 1rem", cursor: "pointer", fontSize: "0.8rem", fontWeight: "bold" }}>+ ADD NEW EBOOK</button>
          </div>
          
          {ebookLoading ? <p>Loading library...</p> : ebooks.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {ebooks.map(e => {
                const isFeatured = (e.category || "").split(",").map((c: string) => c.trim()).includes("featured");
                return (
                  <button 
                    key={e.id} 
                    onClick={() => handleSelectEbook(e)}
                    style={{ 
                      background: ebookEditingId === e.id ? "var(--accent-color)" : "transparent", 
                      color: ebookEditingId === e.id ? "#000" : "var(--accent-color)", 
                      border: `1px solid ${ebookEditingId === e.id ? "var(--accent-color)" : "#444"}`, 
                      padding: "0.4rem 1rem", 
                      cursor: "pointer",
                      fontSize: "0.85rem"
                    }}
                  >
                    {e.name} {isFeatured && "⭐"}
                  </button>
                );
              })}
            </div>
          ) : <p style={{ fontStyle: "italic", fontSize: "0.9rem" }}>No eBooks in the catalog yet.</p>}
        </div>

        <div style={{ background: "var(--card-bg)", padding: "2rem", border: "1px solid var(--border-color)" }}>
          <h3 style={{ marginBottom: "1.5rem", borderBottom: "1px solid #333", paddingBottom: "0.5rem" }}>{ebookEditingId ? `Edit: ${ebookTitle}` : "Feature a New eBook"}</h3>
          <form onSubmit={handleSaveEbook} style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>Title</label>
                <input required value={ebookTitle} onChange={e => setEbookTitle(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>Author</label>
                <input required value={ebookAuthor} onChange={e => setEbookAuthor(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
              </div>
            </div>
            
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", marginBottom: "0.5rem" }}>Price (USD)</label>
                <input required type="number" step="0.01" value={ebookPrice} onChange={e => setEbookPrice(e.target.value)} style={{ ...inputStyle, width: "100%" }} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", paddingTop: "1.8rem" }}>
                <input type="checkbox" id="isEbookFeatured" checked={isEbookFeatured} onChange={e => setIsEbookFeatured(e.target.checked)} style={{ width: "20px", height: "20px", cursor: "pointer" }} />
                <label htmlFor="isEbookFeatured" style={{ cursor: "pointer", fontWeight: "bold", color: isEbookFeatured ? "var(--accent-color)" : "inherit" }}>Feature on Homepage</label>
              </div>
            </div>

            <div>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Description (Optional)</label>
              <textarea value={ebookDescription} onChange={e => setEbookDescription(e.target.value)} rows={3} style={{ ...inputStyle, width: "100%", fontFamily: "var(--font-body)", resize: "vertical" }} />
            </div>

            <div style={{ padding: "1rem", background: "#0a0a0c", border: "1px dashed #333" }}>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Upload Book Cover {ebookImageUrl && "— File Active"}</label>
              <input type="file" accept="image/*" onChange={handleEbookImageUrlUpload} style={{ color: "var(--accent-color)", width: "100%" }} />
              {ebookImageUrl && <img src={ebookImageUrl} alt="Preview" style={{ height: "100px", marginTop: "1rem", border: "1px solid #333" }} />}
            </div>

            <div style={{ padding: "1rem", background: "#0a0a0c", border: "1px dashed #333" }}>
              <label style={{ display: "block", marginBottom: "0.5rem" }}>Upload eBook File (EPUB, PDF, ZIP) {ebookFileUrl && "— File Active"}</label>
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <input type="url" placeholder="Or paste external download link here..." value={ebookFileUrl} onChange={e => setEbookFileUrl(e.target.value)} style={inputStyle} />
                <div style={{ borderTop: "1px solid #333", paddingTop: "1rem" }}>
                  <p style={{ margin: "0 0 0.5rem 0", fontSize: "0.8rem", color: "var(--accent-color)" }}>Or Upload File to Supabase:</p>
                  <input type="file" accept=".epub,.pdf,.zip" onChange={handleEbookFileUpload} style={{ color: "var(--accent-color)", width: "100%" }} />
                </div>
              </div>
              {ebookFileUrl && <p style={{ color: "#4caf50", fontSize: "0.8rem", marginTop: "0.5rem", wordBreak: "break-all" }}>{ebookEditingId ? "File is set. Upload new file or paste link to overwrite." : "File ready!"} <br/><span style={{opacity: 0.7}}>{ebookFileUrl}</span></p>}
            </div>

            <div style={{ display: "flex", gap: "1rem" }}>
              <button type="submit" className="btn-action" style={{ flex: 1 }}>{ebookEditingId ? "Update eBook" : "Add to Library"}</button>
              {ebookEditingId && (
                <>
                  <button type="button" onClick={() => handleSelectEbook(null)} style={{ background: "transparent", border: "1px solid #444", color: "#888", padding: "0 1.5rem" }}>Cancel</button>
                  <button type="button" onClick={() => handleDeleteEbook(ebookEditingId, ebookTitle)} style={{ background: "transparent", border: "1px solid #f44336", color: "#f44336", padding: "0 1.5rem" }}>Delete</button>
                </>
              )}
            </div>
            {ebookStatus && <p style={{ color: "var(--accent-hover)", fontStyle: "italic", textAlign: "center" }}>{ebookStatus}</p>}
          </form>
        </div>
      </div>

      {/* ─── PURCHASE HISTORY ─── */}
      <div style={{ marginTop: "4rem", borderTop: "2px solid var(--border-color)", paddingTop: "2.5rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "1.5rem" }}>
          <div>
            <h2 style={{ marginBottom: "0.5rem" }}>🛍️ Purchase History</h2>
            <p style={{ fontFamily: "var(--font-body)", color: "var(--text-color)", opacity: 0.7, margin: 0, fontSize: "0.95rem" }}>
              Track sales and transactions made on the storefront.
            </p>
          </div>
          <button 
            type="button"
            onClick={handleSyncPurchases}
            disabled={syncing}
            style={{
              background: "transparent",
              color: "var(--accent-color)",
              border: "1px solid var(--accent-color)",
              padding: "0.5rem 1rem",
              cursor: "pointer",
              fontFamily: "var(--font-heading)",
              fontSize: "0.8rem",
              transition: "all 0.2s"
            }}
          >
            {syncing ? "Syncing..." : "Sync Stripe Purchases"}
          </button>
        </div>

        {/* STATS OVERVIEW */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1.5rem", marginBottom: "2rem" }}>
          <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-color)", padding: "1.5rem", borderRadius: "4px" }}>
            <p style={{ margin: 0, fontSize: "0.75rem", textTransform: "uppercase", color: "#888", letterSpacing: "0.1em" }}>Total Revenue</p>
            <p style={{ margin: "0.5rem 0 0 0", fontSize: "2rem", color: "var(--accent-color)", fontFamily: "var(--font-heading)", fontWeight: "bold" }}>
              ${(purchases.reduce((acc, p) => acc + p.amount_total, 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-color)", padding: "1.5rem", borderRadius: "4px" }}>
            <p style={{ margin: 0, fontSize: "0.75rem", textTransform: "uppercase", color: "#888", letterSpacing: "0.1em" }}>Total Orders</p>
            <p style={{ margin: "0.5rem 0 0 0", fontSize: "2rem", color: "#fff", fontFamily: "var(--font-heading)", fontWeight: "bold" }}>
              {purchases.length}
            </p>
          </div>
          <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-color)", padding: "1.5rem", borderRadius: "4px" }}>
            <p style={{ margin: 0, fontSize: "0.75rem", textTransform: "uppercase", color: "#888", letterSpacing: "0.1em" }}>Product Distribution</p>
            <p style={{ margin: "0.5rem 0 0 0", fontSize: "1.2rem", color: "#d1ccb8", fontFamily: "var(--font-heading)" }}>
              {purchases.filter(p => !p.is_physical).length} Digital<br/>
              {purchases.filter(p => p.is_physical).length} Physical
            </p>
          </div>
        </div>

        {/* SEARCH AND FILTERS */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem", alignItems: "center" }}>
          <input 
            type="text" 
            placeholder="Search by customer name, email, or product..." 
            value={purchaseSearch} 
            onChange={e => setPurchaseSearch(e.target.value)} 
            style={{ ...inputStyle, flex: 1, minWidth: "250px", padding: "0.6rem" }} 
          />
          <div style={{ display: "flex", gap: "0.5rem" }}>
            {(["all", "physical", "digital"] as const).map(type => (
              <button 
                key={type}
                type="button"
                onClick={() => setPurchaseFilter(type)}
                style={{
                  background: purchaseFilter === type ? "var(--accent-color)" : "transparent",
                  color: purchaseFilter === type ? "#000" : "var(--accent-color)",
                  border: `1px solid ${purchaseFilter === type ? "var(--accent-color)" : "#444"}`,
                  padding: "0.4rem 1rem",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                  textTransform: "capitalize"
                }}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* TRANSACTIONS TABLE */}
        {purchasesLoading ? (
          <p style={{ fontStyle: "italic", fontSize: "0.9rem" }}>Loading purchases...</p>
        ) : purchases.length > 0 ? (
          filteredPurchases.length > 0 ? (
            <div style={{ background: "#0a0a0c", border: "1px solid #333" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-body)", fontSize: "0.9rem" }}>
                <thead style={{ background: "#111", borderBottom: "1px solid #333" }}>
                  <tr>
                    <th style={{ textAlign: "left", padding: "1rem" }}>Date</th>
                    <th style={{ textAlign: "left", padding: "1rem" }}>Customer</th>
                    <th style={{ textAlign: "left", padding: "1rem" }}>Product</th>
                    <th style={{ textAlign: "right", padding: "1rem" }}>Amount</th>
                    <th style={{ textAlign: "center", padding: "1rem" }}>Fulfillment</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPurchases.map(p => (
                    <Fragment key={p.id}>
                      <tr style={{ borderBottom: "1px solid #222" }}>
                        <td style={{ padding: "0.8rem 1rem", opacity: 0.8 }}>
                          {new Date(p.created_at).toLocaleDateString()}<br/>
                          <span style={{ fontSize: "0.75rem", opacity: 0.5 }}>{new Date(p.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </td>
                        <td style={{ padding: "0.8rem 1rem" }}>
                          <span style={{ fontWeight: "bold", color: "#fff" }}>{p.customer_name || "Guest"}</span><br/>
                          <span style={{ fontSize: "0.8rem", color: "var(--accent-color)" }}>{p.customer_email}</span>
                        </td>
                        <td style={{ padding: "0.8rem 1rem", color: "#d1ccb8" }}>{p.product_name}</td>
                        <td style={{ padding: "0.8rem 1rem", textAlign: "right", color: "var(--accent-color)", fontWeight: "bold" }}>
                          ${(p.amount_total / 100).toFixed(2)}
                        </td>
                        <td style={{ padding: "0.8rem 1rem", textAlign: "center" }}>
                          {p.is_physical ? (
                            <button 
                              type="button"
                              onClick={() => setExpandedPurchaseId(expandedPurchaseId === p.id ? null : p.id)}
                              style={{ 
                                background: "rgba(227,169,104,0.1)", 
                                color: "var(--accent-color)", 
                                border: "1px solid var(--accent-color)", 
                                padding: "0.3rem 0.6rem", 
                                cursor: "pointer", 
                                fontSize: "0.75rem",
                                borderRadius: "3px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.4rem"
                              }}
                            >
                              📦 Physical {expandedPurchaseId === p.id ? "▲" : "▼"}
                            </button>
                          ) : (
                            <span style={{ fontSize: "0.8rem", color: "#888", background: "#111", padding: "0.2rem 0.5rem", borderRadius: "3px", border: "1px solid #222" }}>
                              💻 Digital
                            </span>
                          )}
                        </td>
                      </tr>
                      {expandedPurchaseId === p.id && p.is_physical && p.shipping_address && (
                        <tr>
                          <td colSpan={5} style={{ background: "#050507", padding: "1.5rem", borderBottom: "1px solid #333" }}>
                            <div style={{ maxWidth: "500px" }}>
                              <h4 style={{ margin: "0 0 1rem 0", color: "var(--accent-color)", borderBottom: "1px solid #222", paddingBottom: "0.5rem" }}>📦 Shipping Details</h4>
                              <p style={{ margin: "0.3rem 0" }}><strong>Recipient:</strong> {p.shipping_address.name || p.customer_name}</p>
                              <p style={{ margin: "0.3rem 0" }}><strong>Street:</strong> {p.shipping_address.address?.line1} {p.shipping_address.address?.line2 ? `, ${p.shipping_address.address.line2}` : ""}</p>
                              <p style={{ margin: "0.3rem 0" }}><strong>City/State/Zip:</strong> {p.shipping_address.address?.city}, {p.shipping_address.address?.state} {p.shipping_address.address?.postal_code}</p>
                              <p style={{ margin: "0.3rem 0" }}><strong>Country:</strong> {p.shipping_address.address?.country}</p>
                              <button 
                                type="button"
                                onClick={() => {
                                  const addr = `${p.shipping_address.name}\n${p.shipping_address.address?.line1}${p.shipping_address.address?.line2 ? ', ' + p.shipping_address.address.line2 : ''}\n${p.shipping_address.address?.city}, ${p.shipping_address.address?.state} ${p.shipping_address.address?.postal_code}\n${p.shipping_address.address?.country}`;
                                  navigator.clipboard.writeText(addr);
                                  alert("Shipping address copied to clipboard!");
                                }}
                                style={{ 
                                  marginTop: "1rem",
                                  background: "transparent", 
                                  color: "var(--accent-color)", 
                                  border: "1px solid var(--accent-color)", 
                                  padding: "0.4rem 0.8rem", 
                                  cursor: "pointer", 
                                  fontSize: "0.8rem",
                                  fontFamily: "var(--font-heading)"
                                }}
                              >
                                Copy Address to Clipboard
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ padding: "2rem", background: "#0a0a0c", border: "1px solid #333", textAlign: "center" }}>
              <p style={{ fontStyle: "italic", color: "#666" }}>No transactions match your criteria.</p>
            </div>
          )
        ) : (
          <div style={{ padding: "2rem", background: "#0a0a0c", border: "1px solid #333", textAlign: "center" }}>
            <p style={{ fontStyle: "italic", color: "#666" }}>No transactions recorded yet.</p>
          </div>
        )}
      </div>

      {/* ─── NEWSLETTER SUBSCRIBERS ─── */}
      <div style={{ marginTop: "4rem", borderTop: "2px solid var(--border-color)", paddingTop: "2.5rem", marginBottom: "4rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "1.5rem" }}>
          <div>
            <h2 style={{ marginBottom: "0.5rem" }}>📧 Newsletter Subscribers</h2>
            <p style={{ fontFamily: "var(--font-body)", color: "var(--text-color)", opacity: 0.7, fontSize: "0.95rem" }}>
              A total of {subscribers.length} souls have joined the sanctuary.
            </p>
          </div>
          {subscribers.length > 0 && (
            <button 
              onClick={() => {
                const emails = subscribers.map(s => s.email).join(", ");
                navigator.clipboard.writeText(emails);
                alert("All subscriber emails copied to clipboard!");
              }}
              style={{ background: "transparent", color: "var(--accent-color)", border: "1px solid var(--accent-color)", padding: "0.5rem 1rem", cursor: "pointer", fontFamily: "var(--font-heading)", fontSize: "0.8rem" }}
            >
              Copy All Emails
            </button>
          )}
        </div>

        {subscribersLoading ? (
          <p style={{ fontStyle: "italic", fontSize: "0.9rem" }}>Loading subscribers...</p>
        ) : subscribers.length > 0 ? (
          <div style={{ background: "#0a0a0c", border: "1px solid #333", maxHeight: "400px", overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-body)", fontSize: "0.9rem" }}>
              <thead style={{ background: "#111", borderBottom: "1px solid #333" }}>
                <tr>
                  <th style={{ textAlign: "left", padding: "1rem" }}>Email Address</th>
                  <th style={{ textAlign: "right", padding: "1rem" }}>Signed Up On</th>
                  <th style={{ textAlign: "right", padding: "1rem" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {subscribers.map(s => (
                  <tr key={s.id} style={{ borderBottom: "1px solid #222" }}>
                    <td style={{ padding: "0.8rem 1rem", color: "var(--accent-color)" }}>{s.email}</td>
                    <td style={{ padding: "0.8rem 1rem", textAlign: "right", opacity: 0.6 }}>{new Date(s.created_at).toLocaleDateString()}</td>
                    <td style={{ padding: "0.8rem 1rem", textAlign: "right" }}>
                      <button 
                        onClick={() => handleDeleteSubscriber(s.id, s.email)}
                        style={{ background: "transparent", color: "#f44336", border: "1px solid #f44336", padding: "0.2rem 0.6rem", cursor: "pointer", fontSize: "0.75rem", fontFamily: "var(--font-heading)" }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: "2rem", background: "#0a0a0c", border: "1px solid #333", textAlign: "center" }}>
            <p style={{ fontStyle: "italic", color: "#666" }}>No subscribers yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
