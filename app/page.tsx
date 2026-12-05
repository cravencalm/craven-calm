"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import AudioPlayer from "./components/AudioPlayer";
import NewsletterForm from "./components/NewsletterForm";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { supabase } from "@/lib/supabase";

type Product = {
  id: number;
  name: string;
  price_cents: number;
  youtube_id: string;
  mp3_preview_url: string;
  zip_file_url: string;
  image_url: string;
  audio_length: string;
  is_physical?: boolean;
  category?: string | null;
  tracks?: { name: string; url: string; duration?: string }[] | null;
};

type FeaturedVideo = {
  id: number;
  title: string;
  youtube_url: string;
};

type Book = {
  id: number;
  title: string;
  author: string;
  image_url: string | null;
  bookshop_url: string;
  is_featured: boolean;
};

/** Extract YouTube video ID from a URL */
function extractYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [featuredVideos, setFeaturedVideos] = useState<FeaturedVideo[]>([]);
  const [featuredBooks, setFeaturedBooks] = useState<Book[]>([]);
  const [featuredEbooks, setFeaturedEbooks] = useState<any[]>([]);

  useEffect(() => {
    async function fetchProducts() {
      const { data } = await supabase.from("products").select("*").order("id", { ascending: false });
      if (data) setProducts(data);
      setLoading(false);
    }
    async function fetchVideos() {
      try {
        const { data, error } = await supabase.from("featured_videos").select("*").order("sort_order", { ascending: true });
        if (data && !error) setFeaturedVideos(data);
      } catch (_) {}
    }
    async function fetchFeaturedBooks() {
      try {
        const { data, error } = await supabase
          .from("books")
          .select("*")
          .eq("is_featured", true)
          .order("id", { ascending: false })
          .limit(4);
        if (data && !error) setFeaturedBooks(data);
      } catch (_) {}
    }
    async function fetchFeaturedEbooks() {
      try {
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .like("category", "%ebook%")
          .like("category", "%featured%")
          .order("id", { ascending: false })
          .limit(4);
        if (data && !error) {
          const mapped = data.map((p: any) => ({
            id: p.id,
            title: p.name,
            author: p.audio_length || "Unknown",
            description: p.youtube_id || "",
            image_url: p.image_url,
            price_cents: p.price_cents
          }));
          setFeaturedEbooks(mapped);
        }
      } catch (_) {}
    }
    fetchProducts();
    fetchVideos();
    fetchFeaturedBooks();
    fetchFeaturedEbooks();
  }, []);

  const handleCheckout = async (productId: string) => {
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <>
      <Navbar />

      <header className="hero">
        <div className="hero-content">
          <h1 className="hero-title">Healing Music & Dark Academia Art for the Soul</h1>
          <div className="hero-divider"></div>
          <p className="hero-subtitle">Stay calm in the darkness, stay calm in the light. 𓆩♱𓆪🖤🧘‍♂️🌙🌙</p>
        </div>
      </header>

      <main style={{ paddingTop: "1rem" }}>
        {/* Sanctuary Radio Promoted Feature Banner */}
        <section style={{ maxWidth: "1200px", margin: "0 auto 3rem", padding: "0" }}>
          <div className="radio-promo-banner" style={{
            background: "var(--card-bg)",
            border: "1px solid var(--border-color)",
            borderTop: "3px solid var(--accent-color)",
            borderRadius: "6px",
            padding: "2rem 2.5rem",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "2rem",
            boxShadow: "inset 0 0 20px rgba(0,0,0,0.8), 0 10px 30px rgba(0,0,0,0.5)",
            backdropFilter: "blur(10px)"
          }}>
            <div style={{ flex: "1 1 500px" }}>
              <div style={{ 
                display: "inline-flex", 
                alignItems: "center", 
                gap: "0.5rem", 
                background: "rgba(227, 169, 104, 0.05)", 
                border: "1px solid rgba(227, 169, 104, 0.2)", 
                borderRadius: "50px", 
                padding: "0.2rem 0.8rem", 
                fontSize: "0.75rem", 
                fontFamily: "var(--font-heading)", 
                color: "var(--accent-color)", 
                fontWeight: "bold", 
                letterSpacing: "0.08em", 
                marginBottom: "1rem" 
              }}>
                <span className="live-dot" style={{ 
                  width: "6px", 
                  height: "6px", 
                  backgroundColor: "#f44336", 
                  borderRadius: "50%", 
                  display: "inline-block", 
                  boxShadow: "0 0 8px #f44336" 
                }}></span>
                NOW BROADCASTING LIVE
              </div>
              <h2 style={{ fontFamily: "var(--font-heading)", color: "var(--accent-color)", fontSize: "1.8rem", margin: "0 0 0.8rem 0", letterSpacing: "0.05em" }}>Sanctuary Radio Stream</h2>
              <p style={{ margin: 0, color: "#a4a195", fontSize: "0.95rem", lineHeight: "1.7" }}>
                Immerse yourself in a continuous, ambient broadcast of healing frequencies, gothic melodies, and candlelight lo-fi curated directly from the sanctuary. Perfect for deep focus, sleep, or finding calm in the dark hours.
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem", alignItems: "center", minWidth: "220px", flex: "1 1 auto" }}>
              {/* Dynamic decorative visualizer preview */}
              <div style={{ display: "flex", alignItems: "flex-end", gap: "3px", height: "24px", opacity: 0.6 }}>
                {Array.from({ length: 14 }).map((_, idx) => (
                  <div key={idx} style={{
                    width: "3px",
                    height: `${8 + (idx % 4) * 4}px`,
                    backgroundColor: "var(--accent-color)",
                    borderRadius: "1px"
                  }}></div>
                ))}
              </div>
              <a href="/radio" className="btn-buy" style={{ 
                textDecoration: "none", 
                textAlign: "center", 
                padding: "0.75rem 2rem", 
                fontSize: "0.95rem", 
                letterSpacing: "0.1em", 
                fontWeight: "bold", 
                background: "transparent", 
                color: "var(--accent-color)", 
                border: "1px solid var(--accent-color)",
                width: "100%",
                transition: "all 0.3s ease"
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = "var(--accent-color)";
                e.currentTarget.style.color = "#000";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.color = "var(--accent-color)";
              }}
              >
                ENTER THE RADIO 📻
              </a>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="features-section" style={{ marginTop: "2rem" }}>
          <div className="features-grid">
            <div className="feature-card">
              <h3 className="card-title">Candlelit Reprieve</h3>
              <div className="card-img-wrapper">
                <img src="/assets/candlelit_reprieve_new.png" alt="Candlelit Reprieve" />
              </div>
              <p className="card-text">
                A warm, flickering glow against the velvet dark. Soft, melodic textures that cradle the mind and invite a gentle, grounded peace in the quiet hours.
              </p>
            </div>
            <div className="feature-card">
              <h3 className="card-title">The Scholar's Focus</h3>
              <div className="card-img-wrapper">
                <img src="/assets/scholars_focus_new.png" alt="The Scholar's Focus" />
              </div>
              <p className="card-text">
                The clarity of early light meeting ancient wisdom. Continuous, rhythmic textures designed to anchor your thoughts in a sanctuary of focus and calm.
              </p>
            </div>
            <div className="feature-card">
              <h3 className="card-title">Celestial Stillness</h3>
              <div className="card-img-wrapper">
                <img src="/assets/celestial_stillness_new.png" alt="Celestial Stillness" />
              </div>
              <p className="card-text">
                The deep, quiet expanse of a clear, star-filled sky. Grounding frequencies that resolve into a luminous, tranquil state, guiding you toward total inner stillness.
              </p>
            </div>
          </div>
        </section>

        <div className="section-divider" id="music">
          <span className="ornament left">&#10086;</span>
          <h2>Latest Music Releases</h2>
          <span className="ornament right">&#10086;</span>
        </div>

        <section id="music-store" className="releases-section">
          <div className="products-grid">
            {loading ? (
              <p style={{ gridColumn: "1 / -1", textAlign: "center", fontStyle: "italic", padding: "2rem" }}>Summoning melodies...</p>
            ) : products.filter(p => !p.is_physical && !((p.category || "").split(",").includes("mobile-wallpaper")) && !((p.category || "").split(",").includes("ebook"))).length > 0 ? (
              products.filter(p => !p.is_physical && !((p.category || "").split(",").includes("mobile-wallpaper")) && !((p.category || "").split(",").includes("ebook"))).slice(0, 4).map((product) => (
                <div className="product-card" key={product.id}>
                  <div className="product-image-wrapper">
                    <img src={product.image_url || "/assets/album_art_1_1775220324510.png"} alt={product.name} />
                    <span className="price-tag">${(product.price_cents / 100).toFixed(2)}</span>
                  </div>
                  <div className="product-info">
                    <h3>{product.name}</h3>
                    <p className="sub-text">Craven Calm Exclusive</p>
                    {product.audio_length && (
                      <p className="audio-length-text">
                        ⏱️ {product.audio_length}
                      </p>
                    )}
                    {(product.mp3_preview_url || (product.tracks && product.tracks.length > 0)) && (
                      <div style={{ marginBottom: "1rem", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                          <p className="preview-label">Audio Preview</p>
                          <AudioPlayer src={product.mp3_preview_url || undefined} tracks={product.tracks || []} />
                      </div>
                    )}
                    <button className="btn-buy stripe-buy" onClick={() => handleCheckout(product.id.toString())}>
                      Buy MP3/ZIP
                    </button>
                  </div>
                </div>
              ))
            ) : (
                <p style={{ gridColumn: "1 / -1", textAlign: "center", fontStyle: "italic" }}>No albums published yet.</p>
            )}
          </div>
          {!loading && products.filter(p => !p.is_physical && !((p.category || "").split(",").includes("mobile-wallpaper"))).length > 0 && (
            <div style={{ textAlign: "center", marginTop: "2.5rem" }}>
              <a href="/music" className="view-all-link">View All Music &rarr;</a>
            </div>
          )}
        </section>

        {/* Featured eBooks Section */}
        {featuredEbooks.length > 0 && (
          <>
            <div className="section-divider" id="ebooks">
              <span className="ornament left">&#10086;</span>
              <h2>Featured eBooks</h2>
              <span className="ornament right">&#10086;</span>
            </div>

            <section id="featured-ebooks" style={{ marginBottom: "4rem" }}>
              <div className="products-grid" style={featuredEbooks.length === 1 ? { display: 'flex', justifyContent: 'center' } : {}}>
                {featuredEbooks.map((ebook) => (
                  <div className="product-card book-card-home" key={ebook.id} style={featuredEbooks.length === 1 ? { maxWidth: '500px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', height: '100%', textAlign: 'center' } : { display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <div className="product-image-wrapper" style={{ aspectRatio: '2/3', position: 'relative', margin: featuredEbooks.length === 1 ? '0 auto' : undefined, maxWidth: featuredEbooks.length === 1 ? '320px' : undefined, width: '100%' }}>
                      <img src={ebook.image_url || "/assets/album_art_1_1775220324510.png"} alt={ebook.title} style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
                      <span className="price-tag">${(ebook.price_cents / 100).toFixed(2)}</span>
                    </div>
                    <div className="product-info" style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'space-between', textAlign: 'center' }}>
                      <div>
                        <h3 style={{ fontSize: '1.3rem', marginBottom: '0.3rem' }}>{ebook.title}</h3>
                        <p className="sub-text" style={{ fontStyle: 'italic', marginBottom: '1rem' }}>by {ebook.author}</p>
                        <p style={{ fontSize: '0.82rem', opacity: 0.7, marginBottom: '1.5rem', lineHeight: '1.45', whiteSpace: 'pre-wrap', textAlign: 'center' }}>
                          {ebook.description || `Hidden Power (Part 1)\n\nIn a world of sorcery, living trees, and ancient magic, peace is the ultimate weapon. Born from a mysterious dragon egg, Sezzon is a silent, swordless samurai who walks a natural path of non-violence, patience, and profound wisdom. Unlike traditional warriors who rely on blades, Sezzon masters deep meditation, teleportation, element-shifting, and powerful spellcraft to neutralize threats without spilling blood.\n\nWhen Sezzon meets Deceased—a former violent swordsman turned leader of a secretive group known as Hidden Power—a profound transformation begins. Inspired by Sezzon’s teachings on emotional mastery and pacifism, Hidden Power discards their physical weapons to protect the land of Sezia through peaceful spellcraft, wisdom, and strategic non-lethal force.\n\nAs dangerous, power-hungry factions like Infinity, The Vultures, and the dark sorcerer Sarro of the Red Sword Gang threaten Sezia with chaotic bloodshed and dark rituals, Hidden Power embarks on a perilous mission. Guided by ancient magic, protective spirits, and the ghost of The Great Queen, Sezzon and his allies—joined by the secretive Dreamweavers and ancient protectors—must outsmart their enemies, destroy the forbidden Thirteen Keys, and uncover Sezzon's true hidden nature before Sezia falls to ruin.`}
                        </p>
                      </div>
                      <button 
                        onClick={() => handleCheckout(ebook.id.toString())} 
                        className="btn-buy book-btn"
                        style={{ border: "none", width: "100%", cursor: "pointer", marginTop: "auto", maxWidth: "250px", margin: "0 auto" }}
                      >
                        Buy eBook
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ textAlign: "center", marginTop: "2.5rem" }}>
                <a href="/ebooks" className="view-all-link">Visit Digital Library &rarr;</a>
              </div>
            </section>
          </>
        )}

        <div className="section-divider" id="artwork">
          <span className="ornament left">&#10086;</span>
          <h2>Ethereal Wall Art</h2>
          <span className="ornament right">&#10086;</span>
        </div>

        <section id="art-store" className="releases-section">
          <div className="products-grid">
            {loading ? (
              <p style={{ gridColumn: "1 / -1", textAlign: "center", fontStyle: "italic", padding: "2rem" }}>Unveiling visions...</p>
            ) : products.filter(p => p.is_physical).length > 0 ? (
              products.filter(p => p.is_physical).slice(0, 4).map((product) => (
                <div className="product-card" key={product.id}>
                  <div className="product-image-wrapper">
                    <img src={product.image_url || "/assets/album_art_1_1775220324510.png"} alt={product.name} />
                    <span className="price-tag">${(product.price_cents / 100).toFixed(2)}</span>
                  </div>
                  <div className="product-info">
                    <h3>{product.name}</h3>
                    <p className="sub-text">Physical Metal Poster</p>
                    {(product.mp3_preview_url || (product.tracks && product.tracks.length > 0)) && (
                      <div style={{ marginBottom: "1rem", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                          <p className="preview-label">Artwork Preview</p>
                          <AudioPlayer src={product.mp3_preview_url || undefined} tracks={product.tracks || []} />
                      </div>
                    )}
                    <button className="btn-buy stripe-buy" onClick={() => handleCheckout(product.id.toString())}>
                      Buy Metal Poster
                    </button>
                  </div>
                </div>
              ))
            ) : (
                <p style={{ gridColumn: "1 / -1", textAlign: "center", fontStyle: "italic" }}>No artwork pieces available yet.</p>
            )}
          </div>
          {!loading && products.filter(p => p.is_physical).length > 0 && (
            <div style={{ textAlign: "center", marginTop: "2.5rem" }}>
              <a href="/music" className="view-all-link">View Full Gallery &rarr;</a>
            </div>
          )}
        </section>

        {/* Featured Books Section */}
        {featuredBooks.length > 0 && (
          <>
            <div className="section-divider" id="library">
              <span className="ornament left">&#10086;</span>
              <h2>Featured Volumes</h2>
              <span className="ornament right">&#10086;</span>
            </div>

            <section id="featured-books" style={{ marginBottom: "4rem" }}>
              <div className="products-grid">
                {featuredBooks.map((book) => (
                  <div className="product-card book-card-home" key={book.id}>
                    <div className="product-image-wrapper" style={{ aspectRatio: '2/3' }}>
                      <img src={book.image_url || "/assets/album_art_1_1775220324510.png"} alt={book.title} style={{ objectFit: 'cover' }} />
                    </div>
                    <div className="product-info">
                      <h3 style={{ fontSize: '1.1rem' }}>{book.title}</h3>
                      <p className="sub-text" style={{ fontStyle: 'italic' }}>by {book.author}</p>
                      <a href={book.bookshop_url} target="_blank" rel="noopener noreferrer" className="btn-buy book-btn" style={{ textDecoration: 'none' }}>
                        View on Bookshop
                      </a>
                    </div>
                  </div>
                ))}
              </div>
              <p style={{ textAlign: "center", fontSize: "0.85rem", opacity: 0.6, marginTop: "2rem", fontStyle: "italic", padding: "0 10%" }}>
                As a Bookshop.org affiliate, Craven Calm earns a commission from qualifying purchases.
              </p>
              <div style={{ textAlign: "center", marginTop: "2.5rem" }}>
                <a href="/books" className="view-all-link">Visit The Library &rarr;</a>
              </div>
            </section>
          </>
        )}

        {/* Featured eBooks section is placed directly below Latest Music Releases */}

        {/* Featured Visuals Section */}
        <div className="section-divider">
          <span className="ornament left">&#10086;</span>
          <h2>Featured Visuals</h2>
          <span className="ornament right">&#10086;</span>
        </div>

        <section style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2rem", marginBottom: "4rem", padding: "0 4%" }}>
          {featuredVideos.length > 0 ? (
            featuredVideos.map((video) => {
              const videoId = extractYouTubeId(video.youtube_url);
              if (!videoId) return null;
              return (
                <div key={video.id} style={{ width: "100%", maxWidth: "800px" }}>
                  {video.title && (
                    <h3 style={{ fontFamily: "var(--font-heading)", color: "var(--accent-color)", marginBottom: "0.75rem", textAlign: "center", fontSize: "1.1rem", letterSpacing: "0.08em" }}>
                      {video.title}
                    </h3>
                  )}
                  <div style={{ padding: "10px", background: "var(--card-bg)", border: "1px solid var(--border-color)", boxShadow: "0 10px 30px rgba(0,0,0,0.8)" }}>
                    <iframe
                      width="100%"
                      height="450"
                      src={`https://www.youtube.com/embed/${videoId}?autoplay=0&controls=1&showinfo=0&rel=0`}
                      title={video.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      style={{ border: "none", display: "block" }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <p style={{ fontStyle: "italic", color: "var(--text-color)", opacity: 0.5 }}>
              No featured videos yet — add some via the Admin CMS.
            </p>
          )}
        </section>

        <NewsletterForm />
      </main>

      <Footer />
    </>
  );
}
