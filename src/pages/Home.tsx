import React, { useEffect, useRef, useState } from 'react';
import { useFirestoreDoc, useFirestoreCollection } from '../hooks/useFirestore';
import { serverTimestamp } from '../firebase/firestore';
import { getShowcase, submitRsvp } from '../services/adminApi';
import type { BoardMember, ShowcasePhoto } from '../services/adminApi';
import { DEFAULT_ABOUT, DEFAULT_HERO, DEFAULT_SETTINGS } from '../data/siteDefaults';
import { createContactMessage, createMembership } from '../services/cms';

// CSS Imports
import '../CSS/style.css';
import '../CSS/Sections/about.css';
import '../CSS/Sections/departments.css';
import '../CSS/Sections/events.css';
import '../CSS/Sections/gallery.css';
import '../CSS/Sections/team.css';
import '../CSS/Sections/join.css';
import '../CSS/Sections/faq.css';
import '../CSS/Sections/contact.css';
import '../CSS/Sections/footer.css';

const galleryCategories: Record<string, string> = {
    music: 'Music', dance: 'Dance', drama: 'Drama', visual: 'Visual Arts'
};

function GalleryLightbox({ photo, position, total, onClose, onMove }: {
    photo: ShowcasePhoto;
    position: number;
    total: number;
    onClose: () => void;
    onMove: (direction: number) => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, []);

    return (
        <dialog ref={dialog} className="gallery-lightbox" aria-label="Gallery photo"
            onCancel={event => { event.preventDefault(); onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}
            onKeyDown={event => {
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault();
                    onMove(event.key === 'ArrowLeft' ? -1 : 1);
                }
            }}>
            <div className="gallery-lightbox-content">
                <button type="button" className="gallery-lightbox-close" aria-label="Close photo" autoFocus onClick={onClose}>×</button>
                <img src={photo.src} alt={photo.title || 'Art Circle gallery photo'} />
                <div className="gallery-lightbox-controls">
                    {total > 1 && <button type="button" aria-label="Previous photo" onClick={() => onMove(-1)}>‹</button>}
                    <div className="gallery-lightbox-caption" aria-live="polite">
                        <h3>{photo.title || 'Art Circle gallery'}</h3>
                        {photo.desc && <p>{photo.desc}</p>}
                        <span>{position} / {total}</span>
                    </div>
                    {total > 1 && <button type="button" aria-label="Next photo" onClick={() => onMove(1)}>›</button>}
                </div>
            </div>
        </dialog>
    );
}

export default function Home() {
    // ----------------------------------------------------------------------
    // DATABASE BINDINGS
    // ----------------------------------------------------------------------
    const [savedSettings, loadingSettings] = useFirestoreDoc('settings', 'singleton');
    const [savedHero, loadingHero] = useFirestoreDoc('hero', 'singleton');
    const [savedAbout, loadingAbout] = useFirestoreDoc('about', 'singleton');
    const [categories] = useFirestoreCollection('categories', true, 'enabled', true);
    const [events] = useFirestoreCollection('events', true, 'status', 'published');
    const settings = { ...DEFAULT_SETTINGS, ...savedSettings };
    const hero = { ...DEFAULT_HERO, ...savedHero };
    const about = { ...DEFAULT_ABOUT, ...savedAbout };
    const [photos, setPhotos] = useState<ShowcasePhoto[]>([]);
    const [board, setBoard] = useState<BoardMember[]>([]);
    const [showcaseStatus, setShowcaseStatus] = useState<'loading' | 'ready' | 'preview' | 'error'>('loading');

    useEffect(() => {
        let active = true;
        getShowcase().then(data => {
            if (active) {
                setPhotos(data.photos);
                setBoard(data.board);
                setShowcaseStatus(data.preview ? 'preview' : 'ready');
            }
        }, () => {
            if (active) setShowcaseStatus('error');
        });
        return () => { active = false; };
    }, []);

    // ----------------------------------------------------------------------
    // COMPONENT INTERACTIVE STATES
    // ----------------------------------------------------------------------
    const [currentSlide, setCurrentSlide] = useState(0);
    const [activeFaq, setActiveFaq] = useState<number | null>(null);
    const [toast, setToast] = useState<{ message: string; show: boolean }>({ message: '', show: false });
    
    // Modals, Drawers & Lightboxes
    const [rsvpDrawer, setRsvpDrawer] = useState<{ open: boolean; event: any }>({ open: false, event: null });
    const [membershipDrawer, setMembershipDrawer] = useState(false);
    const [galleryCategory, setGalleryCategory] = useState('');
    const [photoIndex, setPhotoIndex] = useState<number | null>(null);
    const photoCategories = [...new Set(photos.map(photo => photo.category).filter(Boolean))];
    const visiblePhotos = galleryCategory ? photos.filter(photo => photo.category === galleryCategory) : photos;
    const activePhoto = photoIndex === null ? undefined : visiblePhotos[photoIndex];

    // Contact Form State
    const [contactName, setContactName] = useState('');
    const [contactEmail, setContactEmail] = useState('');
    const [contactMsg, setContactMsg] = useState('');
    const [sendingContact, setSendingContact] = useState(false);

    // RSVP Form State
    const [rsvpName, setRsvpName] = useState('');
    const [rsvpEmail, setRsvpEmail] = useState('');
    const [sendingRsvp, setSendingRsvp] = useState(false);

    // Membership Form State
    const [memberName, setMemberName] = useState('');
    const [memberEmail, setMemberEmail] = useState('');
    const [memberPhone, setMemberPhone] = useState('');
    const [memberCategory, setMemberCategory] = useState('');
    const [memberExp, setMemberExp] = useState('');
    const [memberBio, setMemberBio] = useState('');
    const [submittingMember, setSubmittingMember] = useState(false);

    // Helper functions
    const triggerToast = (msg: string) => {
        setToast({ message: msg, show: true });
        setTimeout(() => setToast({ message: '', show: false }), 4500);
    };

    // Close drawers on backdrop click
    const handleBackdropClick = () => {
        setRsvpDrawer({ open: false, event: null });
        setMembershipDrawer(false);
    };

    // ----------------------------------------------------------------------
    // FORM SUBMISSIONS
    // ----------------------------------------------------------------------
    
    const handleContactSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSendingContact(true);

        const data = {
            name: contactName.trim(),
            email: contactEmail.trim(),
            message: contactMsg.trim(),
            submittedAt: serverTimestamp(),
            read: false,
            attachments: []
        };

        try {
            await createContactMessage(data);
            triggerToast(`Thank you, ${contactName}! Your message has been sent successfully.`);
            setContactName('');
            setContactEmail('');
            setContactMsg('');
        } catch (err) {
            triggerToast('Failed to send message. Please try again.');
        } finally {
            setSendingContact(false);
        }
    };

    const handleRsvpSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const event = rsvpDrawer.event;
        if (!event) return;

        setSendingRsvp(true);
        try {
            await submitRsvp(event.id, rsvpName.trim(), rsvpEmail.trim());
            triggerToast(`You are registered for ${event.title}.`);
            setRsvpName('');
            setRsvpEmail('');
            setRsvpDrawer({ open: false, event: null });
        } catch (error) {
            const code = (error as { code?: string }).code;
            if (code === 'functions/already-exists') {
                triggerToast('This email is already registered for the event.');
            } else if (code === 'functions/resource-exhausted') {
                triggerToast('This event has reached capacity.');
            } else {
                triggerToast('Unable to register. Please try again.');
            }
        } finally {
            setSendingRsvp(false);
        }
    };

    const handleMembershipSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmittingMember(true);

        const data = {
            name: memberName.trim(),
            email: memberEmail.trim(),
            phone: memberPhone.trim(),
            artCategory: memberCategory,
            experience: memberExp,
            bio: memberBio,
            year: new Date().getFullYear().toString(),
            submittedAt: serverTimestamp(),
            status: 'pending'
        };

        try {
            await createMembership(data);
            triggerToast(`Thank you, ${memberName}! Your membership request has been submitted.`);
            setMemberName('');
            setMemberEmail('');
            setMemberPhone('');
            setMemberCategory('');
            setMemberExp('');
            setMemberBio('');
            setMembershipDrawer(false);
        } catch (err) {
            triggerToast('Failed to submit application. Please try again.');
        } finally {
            setSubmittingMember(false);
        }
    };

    // ----------------------------------------------------------------------
    // RENDERING LOGIC HELPERS
    // ----------------------------------------------------------------------
    if (loadingSettings || loadingHero || loadingAbout) {
        return (
            <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0B0B0B', color: '#D8B15C' }}>
                <div style={{ textAlign: 'center' }}>
                    <i className="fas fa-spinner fa-spin" style={{ fontSize: '2.5rem', marginBottom: '16px' }}></i>
                    <p style={{ fontFamily: 'Outfit', letterSpacing: '1px' }}>LOADING CREATIVE GATEWAY...</p>
                </div>
            </div>
        );
    }

    if (settings?.maintenanceMode) {
        return (
            <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0B0B0B', color: '#fff', textAlign: 'center', fontFamily: 'Outfit, sans-serif', padding: '20px' }}>
                <img src={settings.logo} style={{ width: '100px', height: '100px', borderRadius: '50%', border: '3px solid #D8B15C', marginBottom: '24px', boxShadow: '0 0 30px rgba(216, 177, 92, 0.4)' }} alt="Logo" />
                <h1 style={{ fontSize: '3rem', marginBottom: '10px', fontWeight: '700', letterSpacing: '-1px' }}>{settings.websiteName}<span style={{ color: '#D8B15C' }}>.</span></h1>
                <h2 style={{ fontSize: '1.3rem', color: '#D8B15C', marginBottom: '24px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '2px' }}>Be Back Soon</h2>
                <p style={{ color: 'rgba(255,255,255,0.6)', maxWidth: '450px', lineHeight: '1.7', fontSize: '0.95rem', fontFamily: 'Poppins, sans-serif' }}>
                    {settings.footerText || "We are currently upgrading our creative stages to bring you an even better artistic experience. We will be back online shortly!"}
                </p>
            </div>
        );
    }

    const isVideoFile = (src: string) => src.endsWith('.mp4') || src.endsWith('.webm') || src.startsWith('data:video');

    return (
        <div className="home-root">
            {/* HERO SECTION */}
            <section className="hero-frame">
                {/* Background Video/Image */}
                <div className="hero-bg">
                    {isVideoFile(hero.videoUrl) ? (
                        <video autoPlay muted loop playsInline>
                            <source src={hero.videoUrl} type="video/webm" />
                            {hero.videoFallbackUrl && <source src={hero.videoFallbackUrl} type="video/quicktime" />}
                        </video>
                    ) : (
                        <div style={{ width: '100%', height: '100%', background: `url('${hero.videoUrl}') no-repeat center center/cover`, opacity: 0.45 }}></div>
                    )}
                </div>

                {/* The Central Top Notch Logo */}
                {hero.visibility?.logo && (
                    <div className="notch">
                        <div className="logo">
                            <a href="#">
                                <img src={hero.logoUrl} alt="ArtCircle Logo" />
                                <span className="logo-main">{settings.websiteName.replace('SCU ', '')}</span><span className="logo-dot">.</span>
                            </a>
                        </div>
                    </div>
                )}

                {/* Navbar */}
                <header className="navbar">
                    <nav>
                        <ul>
                            <li><a href="#" className="active">Home</a></li>
                            <li><a href="#events">Events</a></li>
                            <li><a href="#gallery">Gallery</a></li>
                        </ul>
                    </nav>

                    <div className="nav-actions">
                        <a href="#about" className="nav-link-alt">About Us</a>
                        <a href="#join" className="nav-link-alt" onClick={(e) => { e.preventDefault(); setMembershipDrawer(true); }}>Join Us</a>
                        <button className="nav-btn" onClick={() => setMembershipDrawer(true)}>Join Art Circle</button>
                    </div>
                </header>

                {/* Main Body Content Layout */}
                <main className="hero-main-layout">
                    {/* Left Side Content */}
                    <div className="hero-content">
                        {hero.visibility?.avatars && (
                            <div className="community">
                                <div className="avatars">
                                    {hero.avatars?.map((src: string, index: number) => (
                                        <img key={index} src={src} alt="Creative Community Member" />
                                    ))}
                                </div>
                                <p>{hero.avatarText}</p>
                            </div>
                        )}

                        <h1>{hero.title}<br />Takes The <span>{hero.titleHighlight}</span></h1>
                        <p className="hero-description">{hero.description}</p>

                        <div className="hero-buttons">
                            <a href={hero.primaryButtonLink} className="btn-primary">{hero.primaryButtonText}</a>
                            <a href={hero.secondaryButtonLink} className="btn-secondary">{hero.secondaryButtonText}</a>
                        </div>
                    </div>

                    {/* Right Side Stacked Panels */}
                    <div className="hero-sidebar">
                        {hero.visibility?.socials && (
                            <div className="social-links">
                                <a href={hero.facebookLink} target="_blank" rel="noreferrer" className="social-btn facebook"><i className="fab fa-facebook-f"></i></a>
                                <a href={hero.instagramLink} target="_blank" rel="noreferrer" className="social-btn instagram"><i className="fab fa-instagram"></i></a>
                                <a href={hero.tiktokLink} target="_blank" rel="noreferrer" className="social-btn tiktok"><i className="fab fa-tiktok"></i></a>
                            </div>
                        )}

                        {hero.visibility?.upcomingCard && hero.upcomingEventCard && (
                            <div className="floating-card">
                                <h3>Upcoming Events</h3>
                                <h2>{hero.upcomingEventCard.title}</h2>
                                <p>{hero.upcomingEventCard.subtitle}</p>
                                <a href={hero.upcomingEventCard.link}>View Details <i className="fas fa-arrow-right"></i></a>
                            </div>
                        )}

                        {hero.visibility?.joinCard && hero.joinCard && (
                            <div className="download-card">
                                <h3>{hero.joinCard.title}</h3>
                                <button onClick={() => setMembershipDrawer(true)}>{hero.joinCard.buttonText}</button>
                            </div>
                        )}
                    </div>
                </main>
            </section>

            {/* ABOUT SHOWCASE */}
            <section className="about-showcase" id="about">
                <div className="about-grid">
                    <div className="about-intro">
                        <span className="section-tag">{about.tag}</span>
                        <h2>{String(about.heading).split(/(Creativity|Community)/g).map((part, index) => index % 2 ? <span key={index}>{part}</span> : part)}</h2>
                        <p>{about.description}</p>
                        <a href={about.buttonLink} className="learn-btn">
                            {about.buttonText} <i className="fas fa-arrow-right"></i>
                        </a>
                    </div>

                    <div className="about-card large-card">
                        <img src={about.largeCardImage} alt="Dance Performance" />
                        <div className="card-overlay">
                            <p>{about.largeCardOverlayText}</p>
                            <button onClick={() => window.location.href = about.largeCardLink}>
                                <i className="fas fa-arrow-up-right-from-square"></i>
                            </button>
                        </div>
                    </div>

                    <div className="about-card small-card">
                        <div className="slider-container">
                            {about.slides?.map((s: any, idx: number) => (
                                <div key={s.id} className={`slide ${idx === currentSlide ? 'active' : ''}`}>
                                    <img src={s.image} alt={s.title} />
                                    <div className="card-content">
                                        <h3>{s.title}</h3>
                                        <p>{s.description}</p>
                                    </div>
                                </div>
                            ))}

                            <div className="slider-controls">
                                <button className="prev-btn" onClick={() => setCurrentSlide((prev) => (prev - 1 + about.slides.length) % about.slides.length)}>
                                    <i className="fas fa-arrow-left"></i>
                                </button>
                                <button className="next-btn" onClick={() => setCurrentSlide((prev) => (prev + 1) % about.slides.length)}>
                                    <i className="fas fa-arrow-right"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Mission + Stats */}
                <div className="mission-section">
                    <div className="mission-info">
                        <div className="mission-logo">
                            <img src={about.mission.logoUrl} alt="ArtCircle Logo" />
                        </div>
                        <div>
                            <span className="section-tag">{about.mission.tag}</span>
                            <h2>{about.mission.heading}</h2>
                            <p>{about.mission.description}</p>
                        </div>
                    </div>

                    <div className="stats-grid">
                        {about.stats?.map((s: any, index: number) => (
                            <div className="stat-card" key={index}>
                                <i className={s.icon}></i>
                                <h3>{s.number}</h3>
                                <p>{s.label}</p>
                            </div>
                        ))}
                    </div>

                    <div className="community-card">
                        <img src={about.mission.communityImage} alt="Community" />
                    </div>
                </div>
            </section>

            {/* ART CATEGORIES */}
            <section className="departments" id="departments">
                <div className="section-header">
                    <span className="section-tag">OUR CATEGORIES</span>
                    <h2>Explore Every Form of <span>Creativity</span></h2>
                    <p>Discover the diverse artistic communities within ArtCircle, where every passion finds its stage.</p>
                </div>

                <div className="department-grid">
                    {categories.filter(c => c.enabled).sort((a,b) => a.displayOrder - b.displayOrder).map(c => (
                        <div className="department-card" key={c.id}>
                            <div className="icon-box">
                                <i className={c.icon}></i>
                            </div>
                            <h3>{c.title}</h3>
                            <p>{c.description}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* EVENTS SECTION */}
            <section className="events" id="events">
                <div className="volumetric-glow blob-1"></div>
                <div className="volumetric-glow blob-2"></div>

                <div className="section-header">
                    <span className="section-tag">UPCOMING EVENTS</span>
                    <h2>Experience Our Next <span>Performance</span></h2>
                </div>

                <div className="event-grid">
                    {events.filter(e => e.status === 'published').map(e => {
                        const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
                        let dateLabel = e.date;
                        try {
                            const dateParts = e.date.split('-');
                            const mNum = parseInt(dateParts[1]) - 1;
                            dateLabel = `${months[mNum]} ${dateParts[2]}`;
                        } catch(err) {}

                        return (
                            <div key={e.id} className="event-card" onClick={() => setRsvpDrawer({ open: true, event: e })}>
                                <div className="event-card-border-glow"></div>
                                <div className="event-card-content">
                                    <span className="event-date">{dateLabel}</span>
                                    <h3>{e.title}</h3>
                                    <p>{e.description.length > 100 ? e.description.substring(0, 100) + '...' : e.description}</p>
                                    <a href="#" className="event-details-trigger" onClick={(evt) => evt.preventDefault()}>{e.featured ? 'Register' : 'View Details'} <i className="fas fa-arrow-right"></i></a>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* GALLERY CURATOR SHOWCASE */}
            <section className="gallery-preview" id="gallery">
                <div className="section-header">
                    <span className="section-tag">GALLERY</span>
                    <h2>Moments That Define <span>ArtCircle</span></h2>
                </div>

                {photoCategories.length > 1 && (
                    <div className="gallery-filter-bar" aria-label="Filter gallery">
                        <button type="button" className={galleryCategory ? 'filter-btn' : 'filter-btn active'}
                            aria-pressed={!galleryCategory} onClick={() => setGalleryCategory('')}>All photos</button>
                        {photoCategories.map(category => (
                            <button type="button" key={category} className={galleryCategory === category ? 'filter-btn active' : 'filter-btn'}
                                aria-pressed={galleryCategory === category} onClick={() => setGalleryCategory(category)}>
                                {galleryCategories[category] || category}
                            </button>
                        ))}
                    </div>
                )}
                {showcaseStatus === 'preview' && (
                    <p className="showcase-status">Local preview is showing the bundled gallery photos and Top Board profiles while Firebase is offline.</p>
                )}
                {showcaseStatus === 'loading' && <p className="showcase-status" role="status">Loading gallery…</p>}
                {showcaseStatus === 'error' && <p className="showcase-status">The gallery is temporarily unavailable.</p>}
                {showcaseStatus === 'ready' && !photos.length && <p className="showcase-status">No photos have been published yet.</p>}
                <div className="gallery-grid">
                    {visiblePhotos.map((photo, index) => (
                        <button type="button" className={`gallery-item ${photo.size}`} key={photo.id} onClick={() => setPhotoIndex(index)}>
                            <img src={photo.src} alt={photo.title || 'Art Circle gallery photo'} loading="lazy" decoding="async" />
                            {photo.title && <span className="gallery-item-title">{photo.title}</span>}
                        </button>
                    ))}
                </div>
            </section>

            {/* COMMITTEE MEMBERS */}
            <section className="team" id="team">
                <div className="section-header">
                    <span className="section-tag">TOP BOARD</span>
                    <h2>Meet the People Behind <span>ArtCircle</span></h2>
                </div>

                {showcaseStatus === 'loading' && <p className="showcase-status" role="status">Loading Top Board…</p>}
                {showcaseStatus === 'error' && <p className="showcase-status">The Top Board is temporarily unavailable.</p>}
                {showcaseStatus === 'ready' && !board.length && <p className="showcase-status">No members have been published yet.</p>}
                <div className="team-grid top-board-grid">
                    {board.map(member => (
                        <article className="member-card" key={member.id}>
                            <div className="member-card-img-wrapper">
                                <img src={member.image || '/ASSETS/logos/logo.jpg'} alt={member.image ? member.name : ''} loading="lazy" />
                            </div>
                            <div className="member-card-info">
                                <h3>{member.name}</h3>
                                <p className="member-role">{member.role}</p>
                                {member.bio && <p className="member-bio">{member.bio}</p>}
                                <div className="member-socials">
                                    {[
                                        [member.linkedin, 'LinkedIn', 'fab fa-linkedin-in'],
                                        [member.instagram, 'Instagram', 'fab fa-instagram'],
                                        [member.twitter, 'X', 'fab fa-twitter']
                                    ].map(([url, label, icon]) => url && url !== '#' && (
                                        <a key={label} href={url} className="social-icon" aria-label={`${member.name} on ${label}`}>
                                            <i className={icon} aria-hidden="true" />
                                        </a>
                                    ))}
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            {/* JOIN US */}
            <section className="join-section" id="join">
                <div className="join-content">
                    <span className="section-tag">BECOME A MEMBER</span>
                    <h2>Ready to Share Your <span>Talent?</span></h2>
                    <p>Join a community of artists, performers, and creators who inspire each other every day.</p>
                    <div className="join-buttons">
                        <a href="#join" className="btn-primary" onClick={(e) => { e.preventDefault(); setMembershipDrawer(true); }}>Join ArtCircle</a>
                        <a href="#contact" className="btn-secondary">Contact Us</a>
                    </div>
                </div>
            </section>

            {/* FAQs */}
            <section className="faq-section" id="faq">
                <div className="section-header">
                    <span className="section-tag">FAQ</span>
                    <h2>Frequently Asked <span>Questions</span></h2>
                </div>

                <div className="faq-container">
                    {/* Simulated FAQs */}
                    {[
                        { q: "How can I join ArtCircle?", a: "Complete the membership sign-up section under our contact form and attend our upcoming orientation session." },
                        { q: "Who can participate in events?", a: "All registered student members can participate in our workshops, closed exhibitions, and performances." },
                        { q: "Do I need previous experience?", a: "Not at all! ArtCircle is built to foster growth. Whether you are an established performer or a beginner, you are welcome." }
                    ].map((f, i) => (
                        <div key={i} className={`faq-item ${activeFaq === i ? 'active' : ''}`}>
                            <button className="faq-question" onClick={() => setActiveFaq(activeFaq === i ? null : i)}>
                                <span>{f.q}</span>
                                <span className="faq-icon"><i className="fas fa-plus"></i></span>
                            </button>
                            {activeFaq === i && (
                                <div className="faq-answer" style={{ maxHeight: '100px' }}>
                                    <p>{f.a}</p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            {/* CONTACT SECTION */}
            <section className="contact-section" id="contact">
                <div className="section-header">
                    <span className="section-tag">CONTACT</span>
                    <h2>Let's Create Something <span>Together</span></h2>
                </div>

                <form className="contact-form" onSubmit={handleContactSubmit}>
                    <div className="contact-form-grid">
                        <div className="form-group">
                            <input type="text" id="form-name" required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder=" " />
                            <label htmlFor="form-name">Your Name</label>
                        </div>
                        <div className="form-group">
                            <input type="email" id="form-email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder=" " />
                            <label htmlFor="form-email">Email Address</label>
                        </div>
                    </div>
                    <div className="form-group textarea-group">
                        <textarea id="form-message" required value={contactMsg} onChange={(e) => setContactMsg(e.target.value)} placeholder=" "></textarea>
                        <label htmlFor="form-message">Your Message</label>
                    </div>

                    <button type="submit" disabled={sendingContact} className="btn-primary contact-submit-btn">
                        <span>{sendingContact ? 'Sending Message...' : 'Send Message'}</span>
                    </button>
                </form>
            </section>

            {/* FOOTER */}
            <footer>
                <div className="footer-grid">
                    <div className="footer-col footer-brand">
                        <div className="footer-logo">
                            <img src={hero.logoUrl} alt="Logo" />
                            <span className="logo-main">{settings.websiteName.replace('SCU ', '')}</span><span className="logo-dot">.</span>
                        </div>
                        <p className="footer-desc">{settings.seoDescription}</p>
                    </div>

                    <div className="footer-col">
                        <h4>Quick Links</h4>
                        <ul className="footer-links">
                            <li><a href="#"><i className="fas fa-chevron-right"></i>Home</a></li>
                            <li><a href="#about"><i className="fas fa-chevron-right"></i>About Us</a></li>
                            <li><a href="#events"><i className="fas fa-chevron-right"></i>Events</a></li>
                            <li><a href="#gallery"><i className="fas fa-chevron-right"></i>Gallery</a></li>
                        </ul>
                    </div>

                    <div className="footer-col">
                        <h4>Contact Info</h4>
                        <ul className="footer-info">
                            <li><i className="fas fa-map-marker-alt"></i><span>{settings.address}</span></li>
                            <li><i className="fas fa-envelope"></i><span>{settings.email}</span></li>
                            <li><i className="fas fa-phone-alt"></i><span>{settings.phone}</span></li>
                        </ul>
                    </div>
                </div>
                <div className="footer-bottom">
                    <p>{settings.footerText}</p>
                </div>
            </footer>

            {/* DRAWERS, MODALS & BACKDROP OVERLAYS */}
            {(rsvpDrawer.open || membershipDrawer) && (
                <div className="overlay-backdrop active" onClick={handleBackdropClick}></div>
            )}

            {/* RSVP Drawer */}
            <div className={`premium-drawer ${rsvpDrawer.open ? 'active' : ''}`}>
                <div className="drawer-header">
                    <h3>Event Registration</h3>
                    <button className="drawer-close-btn" onClick={() => setRsvpDrawer({ open: false, event: null })}><i className="fas fa-xmark"></i></button>
                </div>
                {rsvpDrawer.event && (
                    <div className="drawer-body">
                        <h4>{rsvpDrawer.event.title}</h4>
                        <div className="drawer-meta" style={{ display: 'flex', flexDirection: 'column', gap: '8px', margin: '12px 0' }}>
                            <div><i className="far fa-calendar"></i> {rsvpDrawer.event.date}</div>
                            <div><i className="far fa-clock"></i> {rsvpDrawer.event.time}</div>
                            <div><i className="fas fa-location-dot"></i> {rsvpDrawer.event.venue}</div>
                        </div>
                        <p className="drawer-desc" style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.88rem', lineHeight: '1.5', marginBottom: '20px' }}>{rsvpDrawer.event.description}</p>
                        
                        <h5 className="drawer-form-title" style={{ color: 'var(--gold)', marginBottom: '10px' }}>Reserve Your Spot</h5>
                        <form className="drawer-form" onSubmit={handleRsvpSubmit}>
                            <input type="text" placeholder="Full Name" required value={rsvpName} onChange={e => setRsvpName(e.target.value)} style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '12px' }} />
                            <input type="email" placeholder="Email Address" required value={rsvpEmail} onChange={e => setRsvpEmail(e.target.value)} style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '16px' }} />
                            <button type="submit" disabled={sendingRsvp} className="btn-primary" style={{ width: '100%', padding: '12px', borderRadius: '8px' }}>{sendingRsvp ? 'Registering…' : 'Complete RSVP'}</button>
                        </form>
                    </div>
                )}
            </div>

            {/* Membership Registration Drawer */}
            <div className={`premium-drawer ${membershipDrawer ? 'active' : ''}`}>
                <div className="drawer-header">
                    <h3>Become a Member</h3>
                    <button className="drawer-close-btn" onClick={() => setMembershipDrawer(false)}><i className="fas fa-xmark"></i></button>
                </div>
                <div className="drawer-body">
                    <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '20px', fontSize: '0.9rem' }}>
                        Submit this application to join the SCU Art Circle creative family.
                    </p>
                    <form className="drawer-form" onSubmit={handleMembershipSubmit}>
                        <input type="text" placeholder="Full Name" required value={memberName} onChange={e => setMemberName(e.target.value)} style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '12px' }} />
                        <input type="email" placeholder="Email Address" required value={memberEmail} onChange={e => setMemberEmail(e.target.value)} style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '12px' }} />
                        <input type="text" placeholder="Phone Number" required value={memberPhone} onChange={e => setMemberPhone(e.target.value)} style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '12px' }} />
                        
                        <select required value={memberCategory} onChange={e => setMemberCategory(e.target.value)} style={{ background: 'rgba(0,0,0,0.8)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '12px' }}>
                            <option value="" disabled>Select Artistic Area</option>
                            <option value="music">Music</option>
                            <option value="dance">Dance</option>
                            <option value="drama">Drama</option>
                            <option value="visual">Visual Arts</option>
                            <option value="literature">Literature</option>
                        </select>
                        
                        <input type="text" placeholder="Years of experience / Skills" required value={memberExp} onChange={e => setMemberExp(e.target.value)} style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '12px' }} />
                        <textarea placeholder="Tell us about yourself and why you want to join..." required value={memberBio} onChange={e => setMemberBio(e.target.value)} style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', width: '100%', marginBottom: '16px', height: '100px', fontFamily: 'sans-serif' }}></textarea>
                        
                        <button type="submit" disabled={submittingMember} className="btn-primary" style={{ width: '100%', padding: '12px', borderRadius: '8px' }}>
                            {submittingMember ? 'Submitting Application...' : 'Submit Application'}
                        </button>
                    </form>
                </div>
            </div>

            {activePhoto && photoIndex !== null && (
                <GalleryLightbox photo={activePhoto} position={photoIndex + 1} total={visiblePhotos.length}
                    onClose={() => setPhotoIndex(null)}
                    onMove={direction => setPhotoIndex(index => (index === null ? null :
                        (index + direction + visiblePhotos.length) % visiblePhotos.length))} />
            )}

            {/* Toast System */}
            {toast.show && (
                <div className="toast-container" id="toast-container">
                    <div className="premium-toast show">
                        <i className="fas fa-circle-check"></i>
                        <span>{toast.message}</span>
                    </div>
                </div>
            )}
        </div>
    );
}
