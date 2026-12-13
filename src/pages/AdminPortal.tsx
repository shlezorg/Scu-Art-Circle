import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import type { AdminProfile } from '../context/AuthContext';
import { useFirestoreDoc, useFirestoreCollection } from '../hooks/useFirestore';
import { addDocument, updateDocument, deleteDocument, updateTeamOrder } from '../firebase/firestore';
import { uploadMediaAsset, deleteMediaAsset } from '../firebase/storage';
import { changePassword } from '../firebase/auth';
import { exportSiteContent, restoreSiteContent } from '../services/backup';
import { DEFAULT_ABOUT, DEFAULT_HERO, DEFAULT_SETTINGS } from '../data/siteDefaults';
import {
    saveHeroData, saveAboutData, saveSettingsData,
    createCategory, editCategory, removeCategory,
    createEvent, editEvent, removeEvent,
    createGalleryItem, editGalleryItem, removeGalleryItem,
    createTeamMember, editTeamMember, removeTeamMember,
    updateMembershipStatus,
    removeContactMessage,
    createAnnouncement, editAnnouncement, removeAnnouncement,
    registerAdmin, removeAdmin, featureGalleryPhoto,
    addActivityLog, clearAllActivityLogs
} from '../services/cms';
import { 
    LayoutDashboard, Compass, BookOpen, Tags, Calendar, Image as ImageIcon, Users, 
    Megaphone, IdCard, Mail, ShieldAlert, Sliders, History, LogOut, 
    Plus, Copy, Trash2, Edit, Check, X, FileSpreadsheet, Printer, Download, 
    Upload, AlertTriangle, RefreshCw, Eye, Search, 
    ArrowRight, Folder, ArrowUp, ArrowDown, Bell, CheckCircle2
} from 'lucide-react';

import '../CSS/admin.css';

function errorMessage(error: unknown) {
    return error instanceof Error && error.message ? error.message : 'The request failed. Try again.';
}

function downloadFile(data: string, type: string, name: string) {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function AdminLogin() {
    const { login, error } = useAuth();
    const [busy, setBusy] = useState(false);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        const form = new FormData(event.currentTarget);
        setBusy(true);
        try {
            await login(String(form.get('email')), String(form.get('password')), form.get('remember') === 'on');
        } catch {
            // The auth context displays the sign-in error.
        } finally {
            setBusy(false);
        }
    }

    return (
        <div id="login-screen" className="login-wrapper active">
            <div className="login-bg-glow" />
            <div className="login-card glass-panel">
                <div className="login-logo">
                    <img src="/ASSETS/logos/logo.jpg" alt="" />
                    <span className="logo-main">ArtCircle</span><span className="logo-dot">.</span>
                </div>
                <h2>Art Circle Admin</h2>
                <form onSubmit={submit}>
                    <div className="form-group">
                        <label htmlFor="login-email">Email address</label>
                        <input id="login-email" name="email" type="email" autoComplete="username" required />
                    </div>
                    <div className="form-group">
                        <label htmlFor="login-password">Password</label>
                        <input id="login-password" name="password" type="password" autoComplete="current-password" required />
                    </div>
                    <div className="login-options">
                        <label htmlFor="login-remember" className="checkbox-container">
                            <input id="login-remember" name="remember" type="checkbox" />
                            <span className="checkmark" /> Keep me signed in
                        </label>
                    </div>
                    {error && <p role="alert" className="cms-error">{error}</p>}
                    <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Signing in…' : 'Sign in'}</button>
                </form>
                <a href="/" className="admin-site-return">Back to website</a>
            </div>
        </div>
    );
}

export default function AdminPortal() {
    const { profile, loading } = useAuth();
    if (loading) return <div className="cms-loading" role="status">Checking admin access…</div>;
    if (!profile) return <AdminLogin />;
    return <AdminDashboard key={profile.uid + profile.role} activeUser={profile} />;
}

function AdminDashboard({ activeUser }: { activeUser: AdminProfile }) {
    const { logout, hasPermission } = useAuth();
    const [storedSettings, loadingSettings, settingsError] = useFirestoreDoc('settings', 'singleton');
    const [storedHero, loadingHero, heroError] = useFirestoreDoc('hero', 'singleton');
    const [storedAbout, loadingAbout, aboutError] = useFirestoreDoc('about', 'singleton');
    const settings = { ...DEFAULT_SETTINGS, ...storedSettings };
    const hero = { ...DEFAULT_HERO, ...storedHero };
    const about = { ...DEFAULT_ABOUT, ...storedAbout };

    const [categories, , categoriesError] = useFirestoreCollection('categories');
    const [events, , eventsError] = useFirestoreCollection('events', hasPermission('events'));
    const [gallery, , galleryError] = useFirestoreCollection('gallery', hasPermission('gallery'));
    const [showcase, , showcaseError] = useFirestoreDoc('showcase', 'singleton', hasPermission('gallery'));
    const [team, , teamError] = useFirestoreCollection('team', hasPermission('team'));
    const [announcements, , announcementsError] = useFirestoreCollection('announcements', hasPermission('announcements'));
    const [memberships, , membershipsError] = useFirestoreCollection('memberships', hasPermission('memberships'));
    const [contactMessages, , contactError] = useFirestoreCollection('contactMessages', hasPermission('contact'));
    const [activityLogs, , logsError] = useFirestoreCollection('activityLogs', hasPermission('logs'));
    const [notifications, , notificationsError] = useFirestoreCollection('notifications', hasPermission('notifications'));
    const [usersList, , usersError] = useFirestoreCollection('users', hasPermission('users'));
    const [filesList, , filesError] = useFirestoreCollection('files', hasPermission('gallery'));
    const [rsvps, , rsvpError] = useFirestoreCollection('rsvpRegistrations', hasPermission('rsvps'));
    const dataError = [settingsError, heroError, aboutError, categoriesError, eventsError, galleryError, showcaseError, teamError,
        announcementsError, membershipsError, contactError, logsError, notificationsError, usersError, filesError, rsvpError].find(Boolean);

    const [activeTab, setActiveTab] = useState('dashboard');
    const [sideOpen, setSideOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const actionInProgress = useRef(false);

    // Search & Filters
    const [eventSearch, setEventSearch] = useState('');
    const [eventFilterCat, setEventFilterCat] = useState('all');
    const [eventFilterStatus, setEventFilterStatus] = useState('all');
    const [galleryFilter, setGalleryFilter] = useState('all');
    const [memberSearch, setMemberSearch] = useState('');
    const [memberFilterCat, setMemberFilterCat] = useState('all');
    const [memberFilterStatus, setMemberFilterStatus] = useState('all');
    const [contactSearch, setContactSearch] = useState('');
    const [logsSearch, setLogsSearch] = useState('');
    
    // Selected / Active rows
    const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
    
    // File Manager Folder Navigation
    const [currentFolder, setCurrentFolder] = useState('/gallery');
    const [fileSearch, setFileSearch] = useState('');
    
    // Modals state
    const [modalCategory, setModalCategory] = useState<{ open: boolean; cat: any }>({ open: false, cat: null });
    const [modalEvent, setModalEvent] = useState<{ open: boolean; event: any }>({ open: false, event: null });
    const [modalGallery, setModalGallery] = useState<{ open: boolean; item: any }>({ open: false, item: null });
    const [modalTeam, setModalTeam] = useState<{ open: boolean; member: any }>({ open: false, member: null });
    const [modalAnnouncement, setModalAnnouncement] = useState<{ open: boolean; notice: any }>({ open: false, notice: null });
    const [modalUser, setModalUser] = useState({ open: false });
    const [modalMembership, setModalMembership] = useState<{ open: boolean; applicant: any }>({ open: false, applicant: null });
    const [modalReply, setModalReply] = useState<{ open: boolean; msg: any }>({ open: false, msg: null });
    const [modalConfirm, setModalConfirm] = useState<{ open: boolean; title: string; message: string; onConfirm: (() => Promise<void>) | null }>({ open: false, title: '', message: '', onConfirm: null });
    const [modalProfile, setModalProfile] = useState(false);
    const [modalChangePass, setModalChangePass] = useState(false);
    // Toast state
    const [toasts, setToasts] = useState<any[]>([]);

    const handleBackdropClick = () => {
        setModalCategory({ open: false, cat: null });
        setModalEvent({ open: false, event: null });
        setModalGallery({ open: false, item: null });
        setModalTeam({ open: false, member: null });
        setModalAnnouncement({ open: false, notice: null });
        setModalUser({ open: false });
        setModalMembership({ open: false, applicant: null });
        setModalReply({ open: false, msg: null });
        setModalConfirm({ open: false, title: '', message: '', onConfirm: null });
        setModalProfile(false);
        setModalChangePass(false);
    };

    const isVideoFile = (src: string) => /\.(mp4|webm|mov|m4v|ogg)(?:[?#]|$)/i.test(src || '') || (src || '').startsWith('data:video');
    const galleryPhotos = gallery.filter(item => item.type !== 'video' && item.src && !isVideoFile(item.src));
    const galleryPhotoIds = new Set(galleryPhotos.map(item => item.id));
    const selectedPhoto = galleryPhotos.find(item => item.id === showcase?.featuredGalleryId)
        || [...galleryPhotos].sort((first, second) => Number(second.featured === true) - Number(first.featured === true) || first.id.localeCompare(second.id))[0];

    const triggerToast = (msg: string, type: 'success' | 'error' | 'warning' | 'info' = 'success') => {
        const id = Math.random().toString(36).substring(2, 9);
        setToasts(prev => [...prev, { id, message: msg, type }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, 4000);
    };

    async function runAction(action: () => Promise<void>) {
        if (actionInProgress.current) return;
        actionInProgress.current = true;
        setPending(true);
        try {
            await action();
        } catch (error) {
            triggerToast(errorMessage(error), 'error');
        } finally {
            actionInProgress.current = false;
            setPending(false);
        }
    }

    function openTab(tab: string) {
        if (!hasPermission(tab)) return;
        setActiveTab(tab);
        setSideOpen(false);
    }

    // ----------------------------------------------------------------------
    // PERMISSIONS HOOKS
    // ----------------------------------------------------------------------
    const checkPermission = (actionTab: string) => {
        return hasPermission(actionTab);
    };

    const enforcePermission = (actionTab: string) => {
        if (!checkPermission(actionTab)) {
            triggerToast(`Security Denied: Your role (${activeUser?.role || 'Guest'}) is unauthorized to edit ${actionTab}.`, 'error');
            return false;
        }
        return true;
    };

    // ----------------------------------------------------------------------
    // DATABASE LOGGING WRITER
    // ----------------------------------------------------------------------
    const writeLog = (name: string, role: string, action: string) => {
        void addActivityLog(name, role, action).catch(() => {
            triggerToast('Saved, but the activity log could not be recorded.', 'warning');
        });
    };

    // ----------------------------------------------------------------------
    // CRUD HANDLERS
    // ----------------------------------------------------------------------

    // Save Hero singleton
    const handleHeroSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!enforcePermission('hero')) return;
        
        const form = e.target as HTMLFormElement;
        const data = {
            title: (form.querySelector('#hero-title') as HTMLInputElement).value,
            titleHighlight: (form.querySelector('#hero-title-highlight') as HTMLInputElement).value,
            description: (form.querySelector('#hero-desc') as HTMLTextAreaElement).value,
            videoUrl: (form.querySelector('#hero-video') as HTMLInputElement).value,
            videoFallbackUrl: (form.querySelector('#hero-video-mov') as HTMLInputElement).value,
            primaryButtonText: (form.querySelector('#hero-btn-primary') as HTMLInputElement).value,
            primaryButtonLink: (form.querySelector('#hero-btn-primary-link') as HTMLInputElement).value,
            secondaryButtonText: (form.querySelector('#hero-btn-secondary') as HTMLInputElement).value,
            secondaryButtonLink: (form.querySelector('#hero-btn-secondary-link') as HTMLInputElement).value,
            facebookLink: (form.querySelector('#hero-fb') as HTMLInputElement).value,
            instagramLink: (form.querySelector('#hero-ig') as HTMLInputElement).value,
            tiktokLink: (form.querySelector('#hero-tt') as HTMLInputElement).value,
            avatarText: (form.querySelector('#hero-avatar-desc') as HTMLInputElement).value,
            visibility: {
                logo: (form.querySelector('#toggle-hero-logo') as HTMLInputElement).checked,
                avatars: (form.querySelector('#toggle-hero-avatars') as HTMLInputElement).checked,
                socials: (form.querySelector('#toggle-hero-socials') as HTMLInputElement).checked,
                upcomingCard: (form.querySelector('#toggle-hero-upcoming') as HTMLInputElement).checked,
                joinCard: (form.querySelector('#toggle-hero-join') as HTMLInputElement).checked
            }
        };

        await saveHeroData(data);
        triggerToast('Hero Section Saved Successfully!', 'success');
        writeLog(activeUser.name, activeUser.role, 'updated hero section properties');
    };

    // Save About singleton
    const handleAboutSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!enforcePermission('about')) return;

        const form = e.target as HTMLFormElement;
        
        // Gather stats
        const statIcons = form.querySelectorAll('.about-stat-icon') as NodeListOf<HTMLInputElement>;
        const statNumbers = form.querySelectorAll('.about-stat-number') as NodeListOf<HTMLInputElement>;
        const statLabels = form.querySelectorAll('.about-stat-label') as NodeListOf<HTMLInputElement>;
        const stats: any[] = [];
        statIcons.forEach((el, index) => {
            stats.push({
                icon: el.value,
                number: statNumbers[index].value,
                label: statLabels[index].value
            });
        });

        const data = {
            tag: (form.querySelector('#about-tag') as HTMLInputElement).value,
            heading: (form.querySelector('#about-heading') as HTMLInputElement).value,
            description: (form.querySelector('#about-description') as HTMLTextAreaElement).value,
            largeCardImage: (form.querySelector('#about-large-card-img') as HTMLInputElement).value,
            largeCardOverlayText: (form.querySelector('#about-large-card-overlay') as HTMLInputElement).value,
            largeCardLink: (form.querySelector('#about-large-card-link') as HTMLInputElement).value,
            mission: {
                logoUrl: (form.querySelector('#about-mission-logo') as HTMLInputElement).value,
                tag: (form.querySelector('#about-mission-tag') as HTMLInputElement).value,
                heading: (form.querySelector('#about-mission-heading') as HTMLInputElement).value,
                description: (form.querySelector('#about-mission-description') as HTMLTextAreaElement).value,
                communityImage: (form.querySelector('#about-mission-community-img') as HTMLInputElement).value
            },
            slides: about?.slides || [], // Preserve slides
            stats
        };

        await saveAboutData(data);
        triggerToast('About Us settings saved successfully.', 'success');
        writeLog(activeUser.name, activeUser.role, 'updated About Us properties');
    };

    // Category CRUD
    const handleCategorySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const id = (form.querySelector('#cat-field-id') as HTMLInputElement).value;
        const title = (form.querySelector('#cat-field-title') as HTMLInputElement).value;
        const icon = (form.querySelector('#cat-field-icon') as HTMLInputElement).value;
        const desc = (form.querySelector('#cat-field-desc') as HTMLTextAreaElement).value;
        const order = parseInt((form.querySelector('#cat-field-order') as HTMLInputElement).value);
        const enabled = (form.querySelector('#cat-field-enabled') as HTMLInputElement).checked;

        const data = { title, icon, description: desc, displayOrder: order, enabled };

        if (id) {
            // Edit
            await editCategory(id, data);
            triggerToast(`Category "${title}" updated.`, 'success');
            writeLog(activeUser.name, activeUser.role, `updated category "${title}"`);
        } else {
            // Create
            const newId = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || crypto.randomUUID();
            await createCategory(newId, data);
            triggerToast(`Category "${title}" created.`, 'success');
            writeLog(activeUser.name, activeUser.role, `created new category "${title}"`);
        }
        setModalCategory({ open: false, cat: null });
    };

    const handleDeleteCategory = (id: string, name: string) => {
        if (!enforcePermission('categories')) return;
        setModalConfirm({
            open: true,
            title: 'Delete Category',
            message: `Are you sure you want to permanently delete the category "${name}"?`,
            onConfirm: async () => {
                await removeCategory(id);
                triggerToast('Category deleted.', 'success');
                writeLog(activeUser.name, activeUser.role, `deleted category "${name}"`);
            }
        });
    };

    // Events CRUD
    const handleEventSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const id = (form.querySelector('#event-field-id') as HTMLInputElement).value;
        
        const data = {
            title: (form.querySelector('#event-field-title') as HTMLInputElement).value,
            category: (form.querySelector('#event-field-category') as HTMLSelectElement).value,
            description: (form.querySelector('#event-field-desc') as HTMLTextAreaElement).value,
            banner: (form.querySelector('#event-field-banner') as HTMLInputElement).value || 'ASSETS/images/Singers.svg',
            venue: (form.querySelector('#event-field-venue') as HTMLInputElement).value,
            date: (form.querySelector('#event-field-date') as HTMLInputElement).value,
            time: (form.querySelector('#event-field-time') as HTMLInputElement).value,
            organizer: (form.querySelector('#event-field-organizer') as HTMLInputElement).value,
            guestArtists: (form.querySelector('#event-field-artists') as HTMLInputElement).value,
            maxParticipants: parseInt((form.querySelector('#event-field-max') as HTMLInputElement).value),
            registrationLink: (form.querySelector('#event-field-link') as HTMLInputElement).value,
            status: (form.querySelector('#event-field-status') as HTMLSelectElement).value,
            featured: (form.querySelector('#event-field-featured') as HTMLInputElement).checked,
            countdownTimer: (form.querySelector('#event-field-timer') as HTMLInputElement).checked,
        };

        if (id) {
            // Edit
            await editEvent(id, data);
            triggerToast(`Event "${data.title}" updated.`, 'success');
            writeLog(activeUser.name, activeUser.role, `edited event performance "${data.title}"`);
        } else {
            // Add
            const newId = crypto.randomUUID();
            await createEvent(newId, data);
            
            // Notification dispatch
            triggerToast(`Event "${data.title}" created successfully.`, 'success');
            writeLog(activeUser.name, activeUser.role, `created new event "${data.title}"`);
        }
        setModalEvent({ open: false, event: null });
    };

    const handleDuplicateEvent = async (item: any) => {
        if (!enforcePermission('events')) return;
        const newId = crypto.randomUUID();
        const duplicated = {
            ...item,
            id: newId,
            title: `${item.title} (Duplicate)`,
            status: 'draft',
            featured: false
        };
        await createEvent(newId, duplicated);
        triggerToast(`Duplicated "${item.title}" to draft.`, 'success');
    };

    const handleDeleteEvent = (id: string, name: string) => {
        if (!enforcePermission('events')) return;
        setModalConfirm({
            open: true,
            title: 'Delete Performance Event',
            message: `Are you sure you want to permanently wipe "${name}"?`,
            onConfirm: async () => {
                await removeEvent(id);
                triggerToast('Event deleted.', 'success');
                writeLog(activeUser.name, activeUser.role, `deleted event "${name}"`);
            }
        });
    };

    const toggleEventFeatured = async (item: any) => {
        if (!enforcePermission('events')) return;
        const data = { featured: !item.featured };
        await editEvent(item.id, data);
        triggerToast(`Featured state updated for "${item.title}".`, 'info');
    };

    // Gallery CRUD
    const handleGallerySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const id = (form.querySelector('#gallery-field-id') as HTMLInputElement).value;
        const data = {
            title: (form.querySelector('#gallery-field-title') as HTMLInputElement).value,
            category: (form.querySelector('#gallery-field-category') as HTMLSelectElement).value,
            desc: (form.querySelector('#gallery-field-desc') as HTMLTextAreaElement).value,
            size: (form.querySelector('#gallery-field-size') as HTMLSelectElement).value
        };
        await editGalleryItem(id, data);
        triggerToast('Media properties saved.', 'success');
        setModalGallery({ open: false, item: null });
    };

    const handleDeleteGalleryItem = (id: string) => {
        if (!enforcePermission('gallery')) return;
        setModalConfirm({
            open: true,
            title: 'Delete Gallery Media',
            message: 'Are you sure you want to permanently delete this media file from the gallery?',
            onConfirm: async () => {
                await removeGalleryItem(id);
                triggerToast('Media removed.', 'success');
                writeLog(activeUser.name, activeUser.role, `deleted gallery item #${id}`);
            }
        });
    };

    // Team CRUD
    const handleTeamSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const id = (form.querySelector('#team-field-id') as HTMLInputElement).value;
        const data = {
            name: (form.querySelector('#team-field-name') as HTMLInputElement).value,
            role: (form.querySelector('#team-field-role') as HTMLSelectElement).value,
            image: (form.querySelector('#team-field-photo') as HTMLInputElement).value || 'ASSETS/images/p.jpeg',
            bio: (form.querySelector('#team-field-bio') as HTMLTextAreaElement).value,
            email: (form.querySelector('#team-field-email') as HTMLInputElement).value,
            phone: (form.querySelector('#team-field-phone') as HTMLInputElement).value,
            linkedin: (form.querySelector('#team-field-linkedin') as HTMLInputElement).value,
            instagram: (form.querySelector('#team-field-instagram') as HTMLInputElement).value,
            twitter: (form.querySelector('#team-field-twitter') as HTMLInputElement).value,
            displayOrder: parseInt((form.querySelector('#team-field-order') as HTMLInputElement).value),
            active: (form.querySelector('#team-field-active') as HTMLInputElement).checked
        };

        if (id) {
            await editTeamMember(id, data);
            triggerToast(`Member "${data.name}" profile saved.`, 'success');
            writeLog(activeUser.name, activeUser.role, `edited committee member "${data.name}"`);
        } else {
            await createTeamMember(data);
            triggerToast(`Member profile "${data.name}" created.`, 'success');
            writeLog(activeUser.name, activeUser.role, `created new committee profile "${data.name}"`);
        }
        setModalTeam({ open: false, member: null });
    };

    const moveTeamOrder = async (member: any, direction: number) => {
        if (!enforcePermission('team')) return;
        const sorted = [...team].sort((a,b) => a.displayOrder - b.displayOrder);
        const index = sorted.findIndex(t => t.id === member.id);
        const nextIndex = index + direction;
        
        if (nextIndex >= 0 && nextIndex < sorted.length) {
            const swapTarget = sorted[nextIndex];
            const tempOrder = member.displayOrder;
            
            await updateTeamOrder(member.id, swapTarget.displayOrder, swapTarget.id, tempOrder);
        }
    };

    const handleDeleteTeamMember = (id: string, name: string) => {
        if (!enforcePermission('team')) return;
        setModalConfirm({
            open: true,
            title: 'Delete Team Member',
            message: `Are you sure you want to permanently remove "${name}" from directory?`,
            onConfirm: async () => {
                await removeTeamMember(id);
                triggerToast('Member profile deleted.', 'success');
                writeLog(activeUser.name, activeUser.role, `deleted committee profile "${name}"`);
            }
        });
    };

    // Announcements CRUD
    const handleAnnouncementSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const id = (form.querySelector('#ann-field-id') as HTMLInputElement).value;
        const data = {
            title: (form.querySelector('#ann-field-title') as HTMLInputElement).value,
            content: (form.querySelector('#ann-field-content') as HTMLTextAreaElement).value,
            image: (form.querySelector('#ann-field-image') as HTMLInputElement).value || 'ASSETS/images/Singers.svg',
            publishDate: (form.querySelector('#ann-field-publish') as HTMLInputElement).value,
            expiryDate: (form.querySelector('#ann-field-expiry') as HTMLInputElement).value,
            pinned: (form.querySelector('#ann-field-pinned') as HTMLInputElement).checked,
            scheduled: (form.querySelector('#ann-field-scheduled') as HTMLInputElement).checked,
            status: (form.querySelector('#ann-field-status') as HTMLSelectElement).value
        };

        if (id) {
            await editAnnouncement(id, data);
            triggerToast('Announcement updated.', 'success');
            writeLog(activeUser.name, activeUser.role, `edited announcement notice "${data.title}"`);
        } else {
            await createAnnouncement(data);
            triggerToast('Announcement notice published.', 'success');
            writeLog(activeUser.name, activeUser.role, `published new announcement "${data.title}"`);
        }
        setModalAnnouncement({ open: false, notice: null });
    };

    const handleDeleteAnnouncement = (id: string) => {
        if (!enforcePermission('announcements')) return;
        setModalConfirm({
            open: true,
            title: 'Delete Notice',
            message: 'Are you sure you want to delete this notice announcement?',
            onConfirm: async () => {
                await removeAnnouncement(id);
                triggerToast('Notice deleted.', 'success');
            }
        });
    };

    // Memberships Approvals
    const handleMembershipStatus = async (id: string, name: string, status: 'approved' | 'rejected') => {
        await updateMembershipStatus(id, status);
        setModalMembership({ open: false, applicant: null });
        triggerToast(`Applicant ${name} registration state marked as ${status}.`, 'success');
        writeLog(activeUser.name, activeUser.role, `${status} membership application for ${name}`);
        
    };

    const handleReplyMessageSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const to = (document.getElementById('reply-to-email-react') as HTMLInputElement).value.trim().replace(/[\r\n]/g, '');
        const subject = (document.getElementById('reply-subject-react') as HTMLInputElement).value;
        const body = (document.getElementById('reply-content-react') as HTMLTextAreaElement).value;
        window.location.href = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        setModalReply({ open: false, msg: null });
    };

    const handleDeleteContactMessage = (id: string) => {
        setModalConfirm({
            open: true,
            title: 'Delete Inbox Message',
            message: 'Are you sure you want to delete this feedback inquiry message?',
            onConfirm: async () => {
                await removeContactMessage(id);
                setSelectedContactId(null);
                triggerToast('Message removed.', 'success');
            }
        });
    };

    // System settings save
    const handleSettingsSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!enforcePermission('settings')) return;

        const form = e.target as HTMLFormElement;
        const data = {
            websiteName: (form.querySelector('#settings-site-name') as HTMLInputElement).value,
            logo: (form.querySelector('#settings-logo-url') as HTMLInputElement).value,
            favicon: (form.querySelector('#settings-favicon') as HTMLInputElement).value || 'favicon.ico',
            footerText: (form.querySelector('#settings-footer-text') as HTMLInputElement).value,
            email: (form.querySelector('#settings-email') as HTMLInputElement).value,
            phone: (form.querySelector('#settings-phone') as HTMLInputElement).value,
            address: (form.querySelector('#settings-address') as HTMLInputElement).value,
            googleMaps: (form.querySelector('#settings-maps') as HTMLInputElement).value,
            facebook: (form.querySelector('#settings-facebook') as HTMLInputElement).value,
            instagram: (form.querySelector('#settings-instagram') as HTMLInputElement).value,
            tiktok: (form.querySelector('#settings-tiktok') as HTMLInputElement).value,
            seoTitle: (form.querySelector('#settings-seo-title') as HTMLInputElement).value,
            seoDescription: (form.querySelector('#settings-seo-desc') as HTMLTextAreaElement).value,
            metaKeywords: (form.querySelector('#settings-seo-keywords') as HTMLInputElement).value,
            openGraphImage: (form.querySelector('#settings-og-img') as HTMLInputElement).value,
            analyticsCode: (form.querySelector('#settings-analytics') as HTMLInputElement).value,
            maintenanceMode: (form.querySelector('#settings-maintenance') as HTMLInputElement).checked,
        };

        await saveSettingsData(data);
        triggerToast('Global configuration settings saved.', 'success');
        writeLog(activeUser.name, activeUser.role, 'updated global website configurations');
    };

    // ----------------------------------------------------------------------
    // REAL-TIME NOTIFICATIONS ENGINE
    // ----------------------------------------------------------------------
    const markAllNotificationsRead = async () => {
        await Promise.all(notifications.filter(n => !n.read).map(n => updateDocument('notifications', n.id, { read: true })));
        triggerToast('All notifications marked as read.');
    };

    const handleBackupExport = async () => {
        if (!enforcePermission('settings')) return;
        const content = await exportSiteContent();
        downloadFile(JSON.stringify(content, null, 2), 'application/json', 'SCU_ArtCircle_Content.json');
        writeLog(activeUser.name, activeUser.role, 'exported website content');
    };

    const handleBackupImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || !enforcePermission('settings')) return;
        setModalConfirm({
            open: true,
            title: 'Restore website content',
            message: 'Matching content IDs will be updated and new IDs will be added. Continue?',
            onConfirm: async () => {
                if (file.size > 4 * 1024 * 1024) throw new Error('Choose a content backup under 4 MB.');
                await restoreSiteContent(JSON.parse(await file.text()));
                writeLog(activeUser.name, activeUser.role, 'restored website content');
                triggerToast('Website content restored.');
            }
        });
    };

    const handleCSVExport = () => {
        if (!enforcePermission('memberships')) return;
        const cell = (value: unknown) => {
            const text = String(value ?? '');
            const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
            return '"' + safe.replaceAll('"', '""') + '"';
        };
        const rows = memberships.map(m => [m.name, m.email, m.phone, m.artCategory, m.year, m.status, m.submittedAt].map(cell).join(','));
        downloadFile(['Name,Email,Phone,Category,Year,Status,SubmittedDate', ...rows].join('\n'),
            'text/csv;charset=utf-8;', 'SCU_ArtCircle_Members.csv');
    };

    const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = '';
        if (!files.length || !enforcePermission('gallery')) return;
        void runAction(async () => {
            for (const file of files) {
                try {
                    const folder = currentFolder.slice(1) || 'root';
                    const asset = await uploadMediaAsset(file, folder);
                    try {
                        await addDocument('files', {
                            name: file.name, type: file.type.startsWith('video/') ? 'video' : 'image',
                            size: file.size, folder: currentFolder, url: asset.url, path: asset.path
                        });
                    } catch (error) {
                        await deleteMediaAsset(asset.path).catch(() => {});
                        throw error;
                    }
                    triggerToast('Uploaded ' + file.name + '.');
                } catch (error) {
                    triggerToast(file.name + ' — ' + errorMessage(error), 'error');
                }
            }
        });
    };

    const addPhotoToGallery = async (file: any) => {
        const existing = gallery.find(item => item.src === file.url);
        if (existing) return;
        await createGalleryItem({
            title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
            category: categories[0]?.id || 'music',
            src: file.url, type: 'image', desc: '', size: '', featured: false
        });
        triggerToast('Photo added to the gallery.');
    };

    const setHomepagePhoto = async (item: any) => {
        await featureGalleryPhoto(item.id);
        triggerToast('Homepage photo updated.');
        writeLog(activeUser.name, activeUser.role, 'selected homepage gallery photo ' + item.title);
    };

    const handleFileDelete = (id: string, name: string) => {
        if (!enforcePermission('gallery')) return;
        const file = filesList.find(item => item.id === id);
        if (!file) return;
        if (gallery.some(item => item.src === file.url)) {
            triggerToast('Remove this photo from the gallery before deleting its file.', 'warning');
            return;
        }
        setModalConfirm({
            open: true,
            title: 'Delete media file',
            message: 'Permanently remove ' + name + ' from the media library?',
            onConfirm: async () => {
                if (file.path) await deleteMediaAsset(file.path);
                await deleteDocument('files', id);
                triggerToast('Media file removed.');
            }
        });
    };

    // ----------------------------------------------------------------------
    // RENDERING WIDGETS
    // ----------------------------------------------------------------------
    if (loadingSettings || loadingHero || loadingAbout) {
        return (
            <div className="flex h-screen items-center justify-center bg-dark text-gold">
                <div className="text-center">
                    <RefreshCw className="animate-spin text-4xl mb-4 mx-auto" />
                    <p className="font-editorial tracking-widest text-sm uppercase">LOADING CMS CHANNELS...</p>
                </div>
            </div>
        );
    }

    // Unread counts
    const unreadMessagesCount = contactMessages.filter(c => !c.read).length;
    const pendingMembershipCount = memberships.filter(m => m.status === 'pending').length;

    return (
        <div id="admin-panel" className={`admin-container${sideOpen ? ' cms-menu-open' : ''}`}>
            {/* SIDEBAR */}
            <aside id="cms-navigation" className="admin-sidebar glass-panel">
                <div className="sidebar-brand">
                    <img src={settings.logo} alt="Logo" className="brand-img" />
                    <div>
                        <span className="logo-main">ArtCircle</span><span className="logo-dot">.</span>
                        <span className="brand-tag">Admin Portal</span>
                    </div>
                </div>

                <nav className="admin-nav" aria-label="Admin sections">
                    <ul className="nav-group" aria-label="Workspace">
                        {hasPermission('dashboard') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => openTab('dashboard')} aria-current={activeTab === 'dashboard' ? 'page' : undefined}}><LayoutDashboard /> <span>Dashboard</span></button></li>
                        {hasPermission('hero') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'hero' ? 'active' : ''}`} onClick={() => openTab('hero')} aria-current={activeTab === 'hero' ? 'page' : undefined}}><Compass /> <span>Hero Section</span></button></li>
                        {hasPermission('about') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'about' ? 'active' : ''}`} onClick={() => openTab('about')} aria-current={activeTab === 'about' ? 'page' : undefined}}><BookOpen /> <span>About Us</span></button></li>
                        {hasPermission('categories') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'categories' ? 'active' : ''}`} onClick={() => openTab('categories')} aria-current={activeTab === 'categories' ? 'page' : undefined}}><Tags /> <span>Art Categories</span></button></li>
                        {hasPermission('events') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'events' ? 'active' : ''}`} onClick={() => openTab('events')} aria-current={activeTab === 'events' ? 'page' : undefined}}><Calendar /> <span>Events</span></button></li>
                        {hasPermission('gallery') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'gallery' ? 'active' : ''}`} onClick={() => openTab('gallery')} aria-current={activeTab === 'gallery' ? 'page' : undefined}}><ImageIcon /> <span>Gallery & Media</span></button></li>
                        {hasPermission('team') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'team' ? 'active' : ''}`} onClick={() => openTab('team')} aria-current={activeTab === 'team' ? 'page' : undefined}}><Users /> <span>Team & Top Board</span></button></li>
                        {hasPermission('announcements') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'announcements' ? 'active' : ''}`} onClick={() => openTab('announcements')} aria-current={activeTab === 'announcements' ? 'page' : undefined}}><Megaphone /> <span>Announcements</span></button></li>
                    </ul>
                    <ul className="nav-group" aria-label="Applications">
                        {hasPermission('memberships') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'memberships' ? 'active' : ''}`} onClick={() => openTab('memberships')} aria-current={activeTab === 'memberships' ? 'page' : undefined}}><IdCard /> <span>Memberships</span> {pendingMembershipCount > 0 && <span className="badge">{pendingMembershipCount}</span>}</button></li>
                        {hasPermission('rsvps') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'rsvps' ? 'active' : ''}`} onClick={() => openTab('rsvps')} aria-current={activeTab === 'rsvps' ? 'page' : undefined}}><Calendar /> <span>Event RSVPs</span></button></li>
                        {hasPermission('contact') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'contact' ? 'active' : ''}`} onClick={() => openTab('contact')} aria-current={activeTab === 'contact' ? 'page' : undefined}}><Mail /> <span>Contact Inbox</span> {unreadMessagesCount > 0 && <span className="badge">{unreadMessagesCount}</span>}</button></li>
                    </ul>
                    <ul className="nav-group" aria-label="Administration">
                        {hasPermission('users') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'users' ? 'active' : ''}`} onClick={() => openTab('users')} aria-current={activeTab === 'users' ? 'page' : undefined}}><ShieldAlert /> <span>Users & Roles</span></button></li>
                        {hasPermission('settings') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => openTab('settings')} aria-current={activeTab === 'settings' ? 'page' : undefined}}><Sliders /> <span>Website Settings</span></button></li>
                        {hasPermission('logs') && <li><button type="button" className={`nav-tab-btn ${activeTab === 'logs' ? 'active' : ''}`} onClick={() => openTab('logs')} aria-current={activeTab === 'logs' ? 'page' : undefined}}><History /> <span>Activity Logs</span></button></li>
                    </ul>
                </nav>

                <div className="sidebar-footer">
                    <a href="/" target="_blank" rel="noreferrer" className="btn-secondary w-full text-center sidebar-view-site">
                        <ArrowRight className="rotate-45" /> View Website
                    </a>
                </div>
            </aside>

            {sideOpen && <button type="button" className="cms-menu-dismiss" aria-label="Close navigation" onClick={() => setSideOpen(false)} />}

            {/* MAIN CONTAINER */}
            <main className="admin-main">
                {/* HEADER */}
                <header className="admin-header glass-panel">
                    <div className="header-left">
                        <button id="sidebar-toggle" className="header-action-btn" type="button" aria-label="Toggle navigation" aria-controls="cms-navigation" aria-expanded={sideOpen} onClick={() => setSideOpen(!sideOpen)}><LayoutDashboard /></button>
                        <span className="cms-header-label">SCU Art Circle</span>
                    </div>
                    <div className="header-right">
                        {hasPermission('notifications') && (
                            <button type="button" className="header-action-btn" title="View unread notifications" aria-label="View unread notifications" onClick={() => openTab('dashboard')}>
                                <Bell />
                                {notifications.some(note => !note.read) && <span className="cms-notification-dot" />}
                            </button>
                        )}

                        {/* User info */}
                        <div className="user-dropdown">
                            <button className="profile-btn" onClick={() => setModalProfile(true)}>
                                <img src={activeUser.avatar} alt="Avatar" />
                                <div className="profile-btn-info">
                                    <span className="profile-name">{activeUser.name}</span>
                                    <span className="profile-role">{activeUser.role}</span>
                                </div>
                            </button>
                        </div>

                        <button onClick={() => void runAction(logout)} className="header-action-btn text-danger ml-2" title="Log Out"><LogOut /></button>
                    </div>
                </header>

                <div className="admin-content" aria-busy={pending}>
                    {dataError && <p className="cms-error" role="alert">Some Firebase data could not be loaded. Refresh the page to retry.</p>}
                    {/* ------------------------------------------------------
                        TAB PANES SWITCH ROUTER
                    ------------------------------------------------------ */}

                    {activeTab === 'dashboard' && (
                        <section className="tab-pane active">
                            <div className="content-header"><div><h1>Dashboard</h1><p className="subtitle">Manage SCU Art Circle content and submissions.</p></div></div>
                            <div className="stats-grid">
                                {[
                                    ['events', 'Published events', events.filter(event => event.status === 'published').length, Calendar],
                                    ['gallery', 'Gallery photos', galleryPhotos.length, ImageIcon],
                                    ['team', 'Active team members', team.filter(member => member.active).length, Users],
                                    ['memberships', 'Pending applications', pendingMembershipCount, IdCard],
                                    ['rsvps', 'Event registrations', rsvps.length, Calendar],
                                    ['contact', 'Unread messages', unreadMessagesCount, Mail],
                                    ['hero', 'Homepage hero', null, Compass],
                                    ['announcements', 'Published notices', announcements.filter(notice => notice.status === 'published').length, Megaphone]
                                ].map(([key, label, count, Icon]) => {
                                    const tab = String(key);
                                    const CardIcon = Icon as typeof Calendar;
                                    return hasPermission(tab) && <button key={tab} className="stat-card glass-panel cms-stat-link" onClick={() => openTab(tab)}>
                                        <CardIcon size={20} />
                                        {typeof count === 'number' && <h2>{count}</h2>}
                                        <span>{String(label)}</span>
                                    </button>;
                                })}
                            </div>
                            {hasPermission('notifications') && (
                                <div className="glass-panel p-6 mt-6">
                                    <div className="panel-header"><h3>Recent notifications</h3>
                                        <button className="btn-secondary" disabled={pending || !notifications.some(note => !note.read)} onClick={() => void runAction(markAllNotificationsRead)}>Mark all read</button>
                                    </div>
                                    <ul className="cms-notification-list">
                                        {[...notifications].sort((first, second) => String(second.time).localeCompare(String(first.time))).slice(0, 10).map(note => (
                                            <li key={note.id}><span>{note.title}</span>{!note.read && <span className="badge">Unread</span>}</li>
                                        ))}
                                        {!notifications.length && <li>No notifications yet.</li>}
                                    </ul>
                                </div>
                            )}
                        </section>
                    )}

                    {/* TAB: HERO SECTION */}
                    {activeTab === 'hero' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Hero Section Settings</h1>
                                    <p className="subtitle">Modify headers, logo paths, and video background loops.</p>
                                </div>
                                <div className="header-actions">
                                    <button type="submit" form="hero-form-react" className="btn-primary"><Check className="w-4 h-4" /> Save Singleton</button>
                                </div>
                            </div>

                            <div className="glass-panel p-6">
                                <form id="hero-form-react" onSubmit={event => { event.preventDefault(); void runAction(() => handleHeroSave(event)); }} className="admin-form">
                                    <div className="form-grid">
                                        <div className="form-group span-2">
                                            <label>Main Title Header</label>
                                            <input type="text" id="hero-title" defaultValue={hero.title} required />
                                        </div>
                                        <div className="form-group">
                                            <label>Highlighted Suffix</label>
                                            <input type="text" id="hero-title-highlight" defaultValue={hero.titleHighlight} required />
                                        </div>
                                        <div className="form-group span-3">
                                            <label>Hero Description</label>
                                            <textarea id="hero-desc" defaultValue={hero.description} rows={3} required></textarea>
                                        </div>
                                        <div className="form-group span-2">
                                            <label>Background Video URL (WEBM)</label>
                                            <input type="text" id="hero-video" defaultValue={hero.videoUrl} />
                                        </div>
                                        <div className="form-group">
                                            <label>Background Video URL (Safari MOV)</label>
                                            <input type="text" id="hero-video-mov" defaultValue={hero.videoFallbackUrl} />
                                        </div>
                                        <div className="form-group">
                                            <label>Primary Button Text</label>
                                            <input type="text" id="hero-btn-primary" defaultValue={hero.primaryButtonText} />
                                        </div>
                                        <div className="form-group">
                                            <label>Primary Button URL Target</label>
                                            <input type="text" id="hero-btn-primary-link" defaultValue={hero.primaryButtonLink} />
                                        </div>
                                        <div className="form-group">
                                            <label>Secondary Button Text</label>
                                            <input type="text" id="hero-btn-secondary" defaultValue={hero.secondaryButtonText} />
                                        </div>
                                        <div className="form-group">
                                            <label>Secondary Button URL Target</label>
                                            <input type="text" id="hero-btn-secondary-link" defaultValue={hero.secondaryButtonLink} />
                                        </div>
                                        <div className="form-group">
                                            <label>Facebook Url</label>
                                            <input type="text" id="hero-fb" defaultValue={hero.facebookLink} />
                                        </div>
                                        <div className="form-group">
                                            <label>Instagram Url</label>
                                            <input type="text" id="hero-ig" defaultValue={hero.instagramLink} />
                                        </div>
                                        <div className="form-group">
                                            <label>TikTok Url</label>
                                            <input type="text" id="hero-tt" defaultValue={hero.tiktokLink} />
                                        </div>
                                        <div className="form-group span-3">
                                            <label>Community Avatar descriptive text</label>
                                            <input type="text" id="hero-avatar-desc" defaultValue={hero.avatarText} />
                                        </div>
                                        <div className="form-group span-3 mt-4">
                                            <h3>Homepage Hero element Visibilities</h3>
                                            <div className="toggle-grid mt-2">
                                                <label className="toggle-container">
                                                    <input type="checkbox" id="toggle-hero-logo" defaultChecked={hero.visibility.logo} />
                                                    <span className="toggle-slider"></span>
                                                    Show Brand Notch
                                                </label>
                                                <label className="toggle-container">
                                                    <input type="checkbox" id="toggle-hero-avatars" defaultChecked={hero.visibility.avatars} />
                                                    <span className="toggle-slider"></span>
                                                    Show Community Group Avatars
                                                </label>
                                                <label className="toggle-container">
                                                    <input type="checkbox" id="toggle-hero-socials" defaultChecked={hero.visibility.socials} />
                                                    <span className="toggle-slider"></span>
                                                    Show Social floating panel
                                                </label>
                                                <label className="toggle-container">
                                                    <input type="checkbox" id="toggle-hero-upcoming" defaultChecked={hero.visibility.upcomingCard} />
                                                    <span className="toggle-slider"></span>
                                                    Show Floating Event Highlight Card
                                                </label>
                                                <label className="toggle-container">
                                                    <input type="checkbox" id="toggle-hero-join" defaultChecked={hero.visibility.joinCard} />
                                                    <span className="toggle-slider"></span>
                                                    Show Floating Join Card
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </div>
                        </section>
                    )}

                    {/* TAB: ABOUT US */}
                    {activeTab === 'about' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>About Us Section Settings</h1>
                                    <p className="subtitle">Modify story details, brand missions, vision objectives, and statistics numbers.</p>
                                </div>
                                <div className="header-actions">
                                    <button type="submit" form="about-form-react" className="btn-primary"><Check className="w-4 h-4" /> Save Singleton</button>
                                </div>
                            </div>

                            <div className="glass-panel p-6">
                                <form id="about-form-react" onSubmit={event => { event.preventDefault(); void runAction(() => handleAboutSave(event)); }} className="admin-form">
                                    <h3>Narrative Text</h3>
                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label>Tag title</label>
                                            <input type="text" id="about-tag" defaultValue={about.tag} />
                                        </div>
                                        <div className="form-group span-2">
                                            <label>Section Header</label>
                                            <input type="text" id="about-heading" defaultValue={about.heading} />
                                        </div>
                                        <div className="form-group span-3">
                                            <label>Story Description Paragraph</label>
                                            <textarea id="about-description" defaultValue={about.description} rows={3}></textarea>
                                        </div>
                                        <div className="form-group">
                                            <label>Large Card Banner Image URL</label>
                                            <input type="text" id="about-large-card-img" defaultValue={about.largeCardImage} />
                                        </div>
                                        <div className="form-group">
                                            <label>Overlay text</label>
                                            <input type="text" id="about-large-card-overlay" defaultValue={about.largeCardOverlayText} />
                                        </div>
                                        <div className="form-group">
                                            <label>Large card details redirection link</label>
                                            <input type="text" id="about-large-card-link" defaultValue={about.largeCardLink} />
                                        </div>
                                    </div>

                                    <hr className="form-divider" />

                                    <h3>Mission statement & Community</h3>
                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label>Mission tag label</label>
                                            <input type="text" id="about-mission-tag" defaultValue={about.mission.tag} />
                                        </div>
                                        <div className="form-group span-2">
                                            <label>Mission header heading</label>
                                            <input type="text" id="about-mission-heading" defaultValue={about.mission.heading} />
                                        </div>
                                        <div className="form-group span-3">
                                            <label>Mission statement descriptions</label>
                                            <textarea id="about-mission-description" defaultValue={about.mission.description} rows={2}></textarea>
                                        </div>
                                        <div className="form-group">
                                            <label>Mission logo brand icon URL</label>
                                            <input type="text" id="about-mission-logo" defaultValue={about.mission.logoUrl} />
                                        </div>
                                        <div className="form-group span-2">
                                            <label>Community Group photograph URL</label>
                                            <input type="text" id="about-mission-community-img" defaultValue={about.mission.communityImage} />
                                        </div>
                                    </div>

                                    <hr className="form-divider" />

                                    <h3>Statistics Widgets Numbers</h3>
                                    {about.stats?.map((s: any, idx: number) => (
                                        <div className="form-grid mt-2 border border-white/5 p-4 rounded-lg mb-4" key={idx}>
                                            <div className="form-group">
                                                <label>Stat {idx+1} FontAwesome Icon class</label>
                                                <input type="text" className="about-stat-icon" defaultValue={s.icon} required />
                                            </div>
                                            <div className="form-group">
                                                <label>Stat {idx+1} Value</label>
                                                <input type="text" className="about-stat-number" defaultValue={s.number} required />
                                            </div>
                                            <div className="form-group">
                                                <label>Stat {idx+1} Descriptive label</label>
                                                <input type="text" className="about-stat-label" defaultValue={s.label} required />
                                            </div>
                                        </div>
                                    ))}
                                </form>
                            </div>
                        </section>
                    )}

                    {/* TAB: ART CATEGORIES */}
                    {activeTab === 'categories' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Art Categories Management</h1>
                                    <p className="subtitle">Enable/disable categories, update description summaries, and sort grid orders.</p>
                                </div>
                                <div className="header-actions">
                                    <button className="btn-primary" onClick={() => setModalCategory({ open: true, cat: null })}><Plus /> Add Category</button>
                                </div>
                            </div>

                            <div className="glass-panel p-6">
                                <div className="table-wrapper">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Sort Order</th>
                                                <th>Icon</th>
                                                <th>Unique Key ID</th>
                                                <th>Title</th>
                                                <th>Description Summary</th>
                                                <th>Display State</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {[...categories].sort((a,b) => a.displayOrder - b.displayOrder).map(c => (
                                                <tr key={c.id}>
                                                    <td><strong>{c.displayOrder}</strong></td>
                                                    <td><i className={`${c.icon} text-lg text-gold`} /></td>
                                                    <td><code>{c.id}</code></td>
                                                    <td><strong>{c.title}</strong></td>
                                                    <td>{c.description}</td>
                                                    <td><span className={`member-badge ${c.enabled ? 'badge-approved' : 'badge-rejected'}`}>{c.enabled ? 'ENABLED' : 'DISABLED'}</span></td>
                                                    <td className="actions-cell">
                                                        <button className="action-btn-sm" onClick={() => setModalCategory({ open: true, cat: c })}><Edit className="w-3 h-3" /></button>
                                                        <button className="action-btn-sm action-btn-danger" onClick={() => handleDeleteCategory(c.id, c.title)}><Trash2 className="w-3 h-3" /></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* TAB: EVENTS */}
                    {activeTab === 'events' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Events Management</h1>
                                    <p className="subtitle">Manage organization schedules, RSVPs, banner visuals, and featured performances.</p>
                                </div>
                                <div className="header-actions">
                                    <button className="btn-primary" onClick={() => setModalEvent({ open: true, event: null })}><Plus /> Add Event</button>
                                </div>
                            </div>

                            {/* Filters row */}
                            <div className="search-filter-panel glass-panel mb-6">
                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>Search text</label>
                                        <input type="text" placeholder="Search by title, location..." value={eventSearch} onChange={e => setEventSearch(e.target.value)} />
                                    </div>
                                    <div className="form-group">
                                        <label>Filter Category</label>
                                        <select value={eventFilterCat} onChange={e => setEventFilterCat(e.target.value)}>
                                            <option value="all">All Category Areas</option>
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Visibility Status</label>
                                        <select value={eventFilterStatus} onChange={e => setEventFilterStatus(e.target.value)}>
                                            <option value="all">All States</option>
                                            <option value="published">Published</option>
                                            <option value="scheduled">Scheduled</option>
                                            <option value="draft">Draft</option>
                                            <option value="archived">Archived</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Grid Table */}
                            <div className="glass-panel p-6">
                                <div className="table-wrapper">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Banner</th>
                                                <th>Title</th>
                                                <th>Category</th>
                                                <th>Date & time</th>
                                                <th>Venue Location</th>
                                                <th>Featured</th>
                                                <th>State</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {events.filter(e => {
                                                const matchText = e.title.toLowerCase().includes(eventSearch.toLowerCase()) || e.venue.toLowerCase().includes(eventSearch.toLowerCase());
                                                const matchCat = eventFilterCat === 'all' || e.category === eventFilterCat;
                                                const matchStatus = eventFilterStatus === 'all' || e.status === eventFilterStatus;
                                                return matchText && matchCat && matchStatus;
                                            }).map(e => (
                                                <tr key={e.id}>
                                                    <td><img src={e.banner} alt="banner" className="table-img" /></td>
                                                    <td><strong>{e.title}</strong></td>
                                                    <td><span className="text-gold capitalize" style={{ fontSize: '0.8rem', fontWeight: 600 }}><i className="fas fa-tag mr-1" /> {e.category}</span></td>
                                                    <td><code>{e.date} | {e.time}</code></td>
                                                    <td><span className="text-xs text-muted"><i className="fas fa-location-dot mr-1" /> {e.venue}</span></td>
                                                    <td>
                                                        <label className="toggle-container">
                                                            <input type="checkbox" checked={!!e.featured} disabled={pending} onChange={() => void runAction(() => toggleEventFeatured(e))} />
                                                            <span className="toggle-slider"></span>
                                                        </label>
                                                    </td>
                                                    <td><span className={`member-badge ${e.status === 'published' ? 'badge-approved' : e.status === 'archived' ? 'badge-rejected' : 'badge-pending'}`}>{e.status.toUpperCase()}</span></td>
                                                    <td className="actions-cell">
                                                        <button className="action-btn-sm" onClick={() => setModalEvent({ open: true, event: e })} title="Edit"><Edit className="w-3 h-3" /></button>
                                                        <button className="action-btn-sm" disabled={pending} onClick={() => void runAction(() => handleDuplicateEvent(e))} title="Duplicate"><Copy className="w-3 h-3" /></button>
                                                        <button className="action-btn-sm action-btn-danger" onClick={() => handleDeleteEvent(e.id, e.title)} title="Delete"><Trash2 className="w-3 h-3" /></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* TAB: GALLERY CURATOR & FILE MANAGER */}
                    {activeTab === 'gallery' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Gallery Curator & Media Library</h1>
                                    <p className="subtitle">Upload a photo, add it to the gallery, then choose which photo appears on the homepage.</p>
                                </div>
                                <div className="header-actions">
                                    <button className="btn-primary" disabled={pending} onClick={() => document.getElementById('media-upload-react')?.click()}><Upload className="w-4 h-4 mr-1" /> Upload media</button>
                                    <input type="file" id="media-upload-react" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime" className="hidden" onChange={handleFileUpload} />
                                </div>
                            </div>

                            {/* Media Folders & Breadcrumbs */}
                            <div className="flex gap-4 mb-6">
                                <button className={`btn-secondary ${currentFolder === '/' ? 'border-gold text-gold bg-gold/5' : ''}`} onClick={() => setCurrentFolder('/')}><Folder className="w-4 h-4 mr-1 inline" /> root /</button>
                                <button className={`btn-secondary ${currentFolder === '/gallery' ? 'border-gold text-gold bg-gold/5' : ''}`} onClick={() => setCurrentFolder('/gallery')}><Folder className="w-4 h-4 mr-1 inline" /> gallery /</button>
                                <button className={`btn-secondary ${currentFolder === '/banners' ? 'border-gold text-gold bg-gold/5' : ''}`} onClick={() => setCurrentFolder('/banners')}><Folder className="w-4 h-4 mr-1 inline" /> banners /</button>
                            </div>

                            {/* File Curator Search */}
                            <div className="search-filter-panel glass-panel mb-6">
                                <div className="gallery-curator-filter">
                                    <div className="curator-search">
                                        <Search />
                                        <input type="text" placeholder="Search files, labels..." value={fileSearch} onChange={e => setFileSearch(e.target.value)} />
                                    </div>
                                    <div className="curator-filters">
                                        <button className={`filter-tab-btn ${galleryFilter === 'all' ? 'active' : ''}`} onClick={() => setGalleryFilter('all')}>All Curated</button>
                                        <button className={`filter-tab-btn ${galleryFilter === 'music' ? 'active' : ''}`} onClick={() => setGalleryFilter('music')}>Music</button>
                                        <button className={`filter-tab-btn ${galleryFilter === 'dance' ? 'active' : ''}`} onClick={() => setGalleryFilter('dance')}>Dance</button>
                                        <button className={`filter-tab-btn ${galleryFilter === 'featured' ? 'active' : ''}`} onClick={() => setGalleryFilter('featured')}>Homepage photo</button>
                                    </div>
                                </div>
                            </div>

                            {/* Media Grid Library */}
                            <div className="glass-panel p-6">
                                <h3>Media library</h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mt-4">
                                    {filesList.filter(f => f.folder === currentFolder && f.name.toLowerCase().includes(fileSearch.toLowerCase())).map(f => (
                                        <div key={f.id} className="relative group rounded-lg overflow-hidden border border-white/5 bg-black/40 flex flex-col justify-between p-2">
                                            {f.type === 'image' ? (
                                                <img src={f.url} alt={f.name} className="w-full h-24 object-cover rounded" />
                                            ) : (
                                                <div className="w-full h-24 bg-gold-tint border border-gold/10 flex items-center justify-center rounded"><ImageIcon className="text-gold w-8 h-8" /></div>
                                            )}
                                            <div className="mt-2 text-xs truncate font-medium text-white/80">{f.name}</div>
                                            <div className="text-[10px] text-muted">{(f.size/1024).toFixed(0)} KB</div>
                                            <div className="cms-media-actions">
                                                {f.type === 'image' && !gallery.some(item => item.src === f.url) &&
                                                    <button className="btn-secondary" disabled={pending} onClick={() => void runAction(() => addPhotoToGallery(f))}>Add to gallery</button>}
                                                <button className="action-btn-sm action-btn-danger" aria-label={'Delete ' + f.name} onClick={() => handleFileDelete(f.id, f.name)}><Trash2 className="w-3 h-3" /></button>
                                            </div>
                                        </div>
                                    ))}
                                    {filesList.filter(f => f.folder === currentFolder).length === 0 && (
                                        <div className="col-span-6 text-center text-muted p-12 text-sm">Empty folder. Upload files directly to populate folder library.</div>
                                    )}
                                </div>
                            </div>

                            <hr className="border-white/5 my-8" />

                            {/* Curated gallery nodes */}
                            <div className="glass-panel p-6">
                                <h3>Gallery photos</h3>
                                {selectedPhoto && <p className="subtitle">Homepage photo <strong>{selectedPhoto.title}</strong></p>}
                                {!galleryPhotos.length && <p className="subtitle">Add a photo from the media library to get started.</p>}
                                <div className="gallery-curator-grid mt-4">
                                    {gallery.filter(item => {
                                        const matchText = item.title.toLowerCase().includes(fileSearch.toLowerCase()) || (item.desc && item.desc.toLowerCase().includes(fileSearch.toLowerCase()));
                                        let matchFilter = true;
                                        if (galleryFilter === 'featured') matchFilter = item.id === selectedPhoto?.id;
                                        else if (galleryFilter !== 'all') matchFilter = item.category === galleryFilter;
                                        return matchText && matchFilter;
                                    }).map(item => (
                                        <div key={item.id} className="gallery-card-admin relative group rounded-lg overflow-hidden border border-white/5 aspect-square">
                                            {isVideoFile(item.src) ? (
                                                <video src={item.src} muted className="w-full h-full object-cover" />
                                            ) : (
                                                <img src={item.src} alt={item.title} className="w-full h-full object-cover" />
                                            )}
                                            {item.id === selectedPhoto?.id && <div className="gallery-star-indicator" aria-label="Homepage photo"><i className="fas fa-star text-gold text-xs" /></div>}
                                            <div className="gallery-card-admin-overlay flex flex-col justify-end p-3 absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-100">
                                                <div className="gallery-card-cat text-gold text-[10px] font-bold uppercase">{item.category}</div>
                                                <div className="gallery-card-title text-sm font-semibold">{item.title}</div>
                                                <div className="gallery-card-actions flex flex-wrap justify-between items-center mt-2">
                                                    {galleryPhotoIds.has(item.id) && item.id !== selectedPhoto?.id &&
                                                        <button className="btn-secondary" disabled={pending} onClick={() => void runAction(() => setHomepagePhoto(item))}>Show on homepage</button>}
                                                    <button className="action-btn-sm" onClick={() => setModalGallery({ open: true, item })}><Edit className="w-3 h-3" /></button>
                                                    <button className="action-btn-sm action-btn-danger" onClick={() => handleDeleteGalleryItem(item.id)}><Trash2 className="w-3 h-3" /></button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </section>
                    )}

                    {/* TAB: TEAM DIRECTORY */}
                    {activeTab === 'team' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Team & Committee Directory</h1>
                                    <p className="subtitle">Set team positions and visibility. The homepage displays one active President and one active Vice President, prioritised by display order.</p>
                                </div>
                                <div className="header-actions">
                                    <button className="btn-primary" onClick={() => setModalTeam({ open: true, member: null })}><Plus /> Add Member</button>
                                </div>
                            </div>

                            <div className="glass-panel p-6">
                                <div className="table-wrapper">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Sort order</th>
                                                <th>Photo</th>
                                                <th>Full Name</th>
                                                <th>Assigned Position</th>
                                                <th>Email & Contacts</th>
                                                <th>Active Status</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {[...team].sort((a,b) => a.displayOrder - b.displayOrder).map((m, index) => (
                                                <tr key={m.id}>
                                                    <td>
                                                        <div className="actions-cell">
                                                            <button className="action-btn-sm" onClick={() => void runAction(() => moveTeamOrder(m, -1))} disabled={pending || index === 0}><ArrowUp className="w-3 h-3" /></button>
                                                            <button className="action-btn-sm" onClick={() => void runAction(() => moveTeamOrder(m, 1))} disabled={pending || index === team.length - 1}><ArrowDown className="w-3 h-3" /></button>
                                                        </div>
                                                    </td>
                                                    <td><img src={m.image} alt="Avatar" className="table-avatar" /></td>
                                                    <td><strong>{m.name}</strong></td>
                                                    <td><span className="member-badge badge-approved text-[10px]">{m.role}</span></td>
                                                    <td><span className="text-xs text-muted font-medium">{m.email} <br />{m.phone || 'N/A'}</span></td>
                                                    <td><span className={`member-badge ${m.active ? 'badge-approved' : 'badge-rejected'}`}>{m.active ? 'ACTIVE' : 'INACTIVE'}</span></td>
                                                    <td className="actions-cell">
                                                        <button className="action-btn-sm" onClick={() => setModalTeam({ open: true, member: m })}><Edit className="w-3 h-3" /></button>
                                                        <button className="action-btn-sm action-btn-danger" onClick={() => handleDeleteTeamMember(m.id, m.name)}><Trash2 className="w-3 h-3" /></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* TAB: ANNOUNCEMENTS */}
                    {activeTab === 'announcements' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Notice Board Announcements</h1>
                                    <p className="subtitle">Publish system-wide notifications, pin topics to homepage top notch, and schedule dates.</p>
                                </div>
                                <div className="header-actions">
                                    <button className="btn-primary" onClick={() => setModalAnnouncement({ open: true, notice: null })}><Plus /> New Notice</button>
                                </div>
                            </div>

                            <div className="glass-panel p-6">
                                <div className="table-wrapper">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Image</th>
                                                <th>Notice Title</th>
                                                <th>Publish Date</th>
                                                <th>Expiry Date</th>
                                                <th>Pinned</th>
                                                <th>Status</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {announcements.map(a => (
                                                <tr key={a.id}>
                                                    <td><img src={a.image || 'ASSETS/images/Singers.svg'} alt="notice" className="table-img" /></td>
                                                    <td><strong>{a.title}</strong></td>
                                                    <td><code>{a.publishDate}</code></td>
                                                    <td><code>{a.expiryDate}</code></td>
                                                    <td><span className={`member-badge ${a.pinned ? 'badge-approved' : 'badge-rejected'}`}>{a.pinned ? 'YES' : 'NO'}</span></td>
                                                    <td><span className={`member-badge ${a.status === 'published' ? 'badge-approved' : 'badge-pending'}`}>{a.status.toUpperCase()}</span></td>
                                                    <td className="actions-cell">
                                                        <button className="action-btn-sm" onClick={() => setModalAnnouncement({ open: true, notice: a })}><Edit className="w-3 h-3" /></button>
                                                        <button className="action-btn-sm action-btn-danger" onClick={() => handleDeleteAnnouncement(a.id)}><Trash2 className="w-3 h-3" /></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* TAB: MEMBERSHIP SUBMISSIONS */}
                    {activeTab === 'memberships' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Membership Applications Registry</h1>
                                    <p className="subtitle">Review intent manifestos, filter lists by Year/Status, and export spreadsheets.</p>
                                </div>
                                <div className="header-actions flex gap-2">
                                    <button className="btn-secondary text-sm" onClick={handleCSVExport}><FileSpreadsheet className="w-4 h-4 mr-1 inline" /> Export CSV Excel</button>
                                    <button className="btn-secondary text-sm" onClick={() => window.print()}><Printer className="w-4 h-4 mr-1 inline" /> Print PDF Registry</button>
                                </div>
                            </div>

                            {/* Filters */}
                            <div className="search-filter-panel glass-panel mb-6">
                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>Search Applicants</label>
                                        <input type="text" placeholder="Search by name, email, statement..." value={memberSearch} onChange={e => setMemberSearch(e.target.value)} />
                                    </div>
                                    <div className="form-group">
                                        <label>Art Area Category</label>
                                        <select value={memberFilterCat} onChange={e => setMemberFilterCat(e.target.value)}>
                                            <option value="all">All Artistic Areas</option>
                                            <option value="music">Music</option>
                                            <option value="dance">Dance</option>
                                            <option value="drama">Drama</option>
                                            <option value="visual">Visual Arts</option>
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Review Status</label>
                                        <select value={memberFilterStatus} onChange={e => setMemberFilterStatus(e.target.value)}>
                                            <option value="all">All Status states</option>
                                            <option value="pending">Pending Review</option>
                                            <option value="approved">Approved</option>
                                            <option value="rejected">Rejected</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Submissions Datagrid */}
                            <div className="glass-panel p-6">
                                <div className="table-wrapper">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Date Submitted</th>
                                                <th>Full name</th>
                                                <th>Contacts Email</th>
                                                <th>Artistic Area</th>
                                                <th>Applied Year</th>
                                                <th>Review State</th>
                                                <th>Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {memberships.filter(m => {
                                                const matchText = m.name.toLowerCase().includes(memberSearch.toLowerCase()) || m.email.toLowerCase().includes(memberSearch.toLowerCase());
                                                const matchCat = memberFilterCat === 'all' || m.artCategory === memberFilterCat;
                                                const matchStatus = memberFilterStatus === 'all' || m.status === memberFilterStatus;
                                                return matchText && matchCat && matchStatus;
                                            }).map(m => (
                                                <tr key={m.id}>
                                                    <td><code>{m.submittedAt?.split('T')[0] || '—'}</code></td>
                                                    <td><strong>{m.name}</strong></td>
                                                    <td><span className="text-xs font-semibold">{m.email} <br /><span className="text-[10px] text-muted">{m.phone}</span></span></td>
                                                    <td><span className="text-gold text-xs font-bold uppercase">{m.artCategory}</span></td>
                                                    <td><code>{m.year || '—'}</code></td>
                                                    <td><span className={`member-badge ${m.status === 'approved' ? 'badge-approved' : m.status === 'rejected' ? 'badge-rejected' : 'badge-pending'}`}>{m.status.toUpperCase()}</span></td>
                                                    <td><button className="action-btn-sm text-gold border-gold/30 w-auto px-3 py-1 flex items-center gap-1 font-semibold text-xs" onClick={() => setModalMembership({ open: true, applicant: m })}><Eye className="w-3 h-3" /> Review</button></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>
                    )}

                    {activeTab === 'rsvps' && (
                        <section className="tab-pane active">
                            <div className="content-header"><div><h1>Event RSVPs</h1><p className="subtitle">Review registrations submitted through the public website.</p></div></div>
                            <div className="glass-panel p-6">
                                <div className="table-wrapper">
                                    <table className="admin-table">
                                        <thead><tr><th>Event</th><th>Name</th><th>Email</th><th>Registered</th></tr></thead>
                                        <tbody>
                                            {[...rsvps].sort((first, second) => String(second.submittedAt).localeCompare(String(first.submittedAt))).map(rsvp => (
                                                <tr key={rsvp.id}><td>{rsvp.eventTitle || events.find(event => event.id === rsvp.eventId)?.title || rsvp.eventId}</td>
                                                    <td>{rsvp.name}</td><td>{rsvp.email}</td><td>{rsvp.submittedAt?.split('T')[0] || '—'}</td></tr>
                                            ))}
                                            {!rsvps.length && <tr><td colSpan={4}>No event registrations yet.</td></tr>}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* TAB: CONTACT US INBOX */}
                    {activeTab === 'contact' && (
                        <section className="tab-pane active">
                            <div className="content-header">
                                <div>
                                    <h1>Contact Form Feedbacks Inbox</h1>
                                    <p className="subtitle">Review messages, mark them as read, and open email drafts to reply.</p>
                                </div>
                            </div>

                            <div className="messages-inbox-layout">
                                <div className="messages-sidebar glass-panel">
                                    <div className="messages-search">
                                        <Search />
                                        <input type="text" placeholder="Search Inbox messages..." value={contactSearch} onChange={e => setContactSearch(e.target.value)} />
                                    </div>
                                    <ul className="message-list-items">
                                        {contactMessages.filter(c => c.name.toLowerCase().includes(contactSearch.toLowerCase()) || c.message.toLowerCase().includes(contactSearch.toLowerCase())).map(c => (
                                            <li key={c.id} className={`message-list-item ${selectedContactId === c.id ? 'active' : ''} ${!c.read ? 'unread' : ''}`} onClick={() => {
                                                setSelectedContactId(c.id);
                                                if (!c.read) void runAction(() => updateDocument('contactMessages', c.id, { read: true }));
                                            }}>
                                                <div className="message-list-item-header">
                                                    <span className="msg-sender font-semibold text-white/95">{c.name}</span>
                                                    <span className="msg-time">{c.submittedAt?.split('T')[0] || '—'}</span>
                                                </div>
                                                <div className="msg-subject font-medium text-gold text-xs">Website Inquiry Query</div>
                                                <div className="msg-body-preview text-xs text-muted truncate">{c.message}</div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="messages-content-view glass-panel">
                                    {selectedContactId ? (
                                        (() => {
                                            const msg = contactMessages.find(c => c.id === selectedContactId);
                                            if (!msg) return null;
                                            return (
                                                <div className="flex flex-col h-full justify-between">
                                                    <div className="msg-view-header border-b border-white/5 pb-4 mb-4">
                                                        <div className="msg-view-title-row flex justify-between items-start">
                                                            <h3 className="msg-view-subject text-lg font-bold">SCU ArtCircle Contact Query</h3>
                                                            <button className="action-btn-sm action-btn-danger" onClick={() => handleDeleteContactMessage(msg.id)}><Trash2 className="w-3.5 h-3.5" /></button>
                                                        </div>
                                                        <div className="msg-view-sender-info flex items-center gap-3 mt-4">
                                                            <div className="msg-view-sender-avatar w-9 h-9 bg-gold text-black font-bold rounded-full flex items-center justify-center">{msg.name.charAt(0).toUpperCase()}</div>
                                                            <div className="msg-view-sender-details flex flex-col">
                                                                <span className="msg-view-sender-name font-semibold text-sm">{msg.name}</span>
                                                                <span className="msg-view-sender-email text-xs text-muted">{msg.email}</span>
                                                            </div>
                                                            <span className="msg-time ml-auto text-xs opacity-60">{msg.submittedAt?.split('T')[0]}</span>
                                                        </div>
                                                    </div>
                                                    <div className="msg-view-body flex-grow text-white/80 leading-relaxed text-sm py-4 whitespace-pre-wrap">{msg.message}</div>
                                                    <div className="msg-view-footer border-t border-white/5 pt-4 flex justify-between">
                                                        <button className="btn-secondary text-sm" onClick={() => void runAction(async () => {
                                                                await updateDocument('contactMessages', msg.id, { read: false });
                                                                setSelectedContactId(null);
                                                                triggerToast('Message marked as unread.', 'info');
                                                            })}><Mail className="w-4 h-4 mr-1 inline" /> Mark Unread</button>
                                                            <button className="btn-primary text-sm" onClick={() => setModalReply({ open: true, msg })}><ArrowRight className="w-4 h-4 mr-1 inline" /> Reply by email</button>
                                                        </div>
                                                    </div>
                                                );
                                            })()
                                        ) : (
                                            <div className="no-message-selected flex flex-col items-center justify-center h-full text-muted gap-2">
                                                <Mail className="w-12 h-12" />
                                                <p className="text-sm">Select a contact message from inbox pane to review details.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* TAB: USERS & ROLES */}
                        {activeTab === 'users' && (
                            <section className="tab-pane active">
                                <div className="content-header">
                                    <div>
                                        <h1>System Users & Admin Roles Matrix</h1>
                                        <p className="subtitle">Create administrative accounts and revoke access when someone leaves the team.</p>
                                    </div>
                                    <div className="header-actions">
                                        <button className="btn-primary" onClick={() => setModalUser({ open: true })}><Plus /> Add Account</button>
                                    </div>
                                </div>

                                <div className="dashboard-grid">
                                    <div className="glass-panel p-6 span-2">
                                        <h3>CMS Administrators</h3>
                                        <div className="table-wrapper mt-4">
                                            <table className="admin-table">
                                                <thead>
                                                    <tr>
                                                        <th>Photo</th>
                                                        <th>Username</th>
                                                        <th>Full Name</th>
                                                        <th>Email Address</th>
                                                        <th>Assigned Role</th>
                                                        <th>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {usersList.map(u => (
                                                        <tr key={u.id}>
                                                            <td><img src={u.avatar} alt="img" className="table-avatar" /></td>
                                                            <td><code>{u.username}</code></td>
                                                            <td><strong>{u.name}</strong></td>
                                                            <td><span className="text-xs font-semibold">{u.email}</span></td>
                                                            <td><span className="member-badge badge-approved text-[10px]">{u.role}</span></td>
                                                            <td>
                                                                {u.role !== 'Super Admin' && u.id !== activeUser.uid ? (
                                                                    <button className="action-btn-sm action-btn-danger" onClick={async () => {
                                                                        setModalConfirm({
                                                                            open: true,
                                                                            title: 'Revoke admin access',
                                                                            message: `Revoke admin access for "${u.username}"?`,
                                                                            onConfirm: async () => {
                                                                                await removeAdmin(u.id);
                                                                                triggerToast('Administrator access revoked.', 'success');
                                                                            }
                                                                        });
                                                                    }}><Trash2 className="w-3 h-3" /></button>
                                                                ) : <span className="text-xs text-muted">Protected</span>}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div className="glass-panel p-6 flex flex-col gap-4">
                                        <h3>Roles Permission Breakdown</h3>
                                        <div className="permissions-matrix space-y-4">
                                            <div className="matrix-item bg-white/3 p-3 rounded-lg border border-white/5">
                                                <strong className="text-gold text-xs uppercase block mb-1">Super Admin</strong>
                                                <p className="text-[11px] text-muted">Full write / edit / delete and recovery permissions across every system settings, backup channels, and account creators.</p>
                                            </div>
                                            <div className="matrix-item bg-white/3 p-3 rounded-lg border border-white/5">
                                                <strong className="text-gold text-xs uppercase block mb-1">Admin</strong>
                                                <p className="text-[11px] text-muted">Authorized to update landing page segments, categories, events. Restricted from database clears or role creators.</p>
                                            </div>
                                            <div className="matrix-item bg-white/3 p-3 rounded-lg border border-white/5">
                                                <strong className="text-gold text-xs uppercase block mb-1">Editor</strong>
                                                <p className="text-[11px] text-muted">Edit static components (Hero, About details) and Announcements. Cannot review contact feedback forms or registries.</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* TAB: WEBSITE SETTINGS */}
                        {activeTab === 'settings' && (
                            <section className="tab-pane active">
                                <div className="content-header">
                                    <div>
                                        <h1>Website settings & Backups</h1>
                                        <p className="subtitle">Configure meta tags, analytics, SEO variables, and export backup files.</p>
                                    </div>
                                    <div className="header-actions">
                                        <button type="submit" form="settings-form-react" className="btn-primary"><Check className="w-4 h-4" /> Save Configuration</button>
                                    </div>
                                </div>

                                <div className="dashboard-grid">
                                    <div className="glass-panel p-6">
                                        <h3>Global Configurations</h3>
                                        <form id="settings-form-react" onSubmit={event => { event.preventDefault(); void runAction(() => handleSettingsSave(event)); }} className="admin-form mt-4">
                                            <div className="form-group">
                                                <label>Website Name</label>
                                                <input type="text" id="settings-site-name" defaultValue={settings.websiteName} required />
                                            </div>
                                            <div className="form-group">
                                                <label>Brand Logo URL</label>
                                                <input type="text" id="settings-logo-url" defaultValue={settings.logo} required />
                                            </div>
                                            <div className="form-group">
                                                <label>Favicon Link icon</label>
                                                <input type="text" id="settings-favicon" defaultValue={settings.favicon} />
                                            </div>
                                            <div className="form-group">
                                                <label>Footer copyright text</label>
                                                <input type="text" id="settings-footer-text" defaultValue={settings.footerText} />
                                            </div>
                                            <div className="form-grid mt-4">
                                                <div className="form-group">
                                                    <label>SEO Title Meta</label>
                                                    <input type="text" id="settings-seo-title" defaultValue={settings.seoTitle} />
                                                </div>
                                                <div className="form-group">
                                                    <label>SEO Keywords Meta</label>
                                                    <input type="text" id="settings-seo-keywords" defaultValue={settings.metaKeywords} />
                                                </div>
                                            </div>
                                            <div className="form-group mt-2">
                                                <label>SEO Description summary</label>
                                                <textarea id="settings-seo-desc" defaultValue={settings.seoDescription} rows={2}></textarea>
                                            </div>
                                            <div className="form-group">
                                                <label>Open Graph Image Url</label>
                                                <input type="text" id="settings-og-img" defaultValue={settings.openGraphImage} />
                                            </div>
                                            <div className="form-group">
                                                <label>Analytics tracking Code</label>
                                                <input type="text" id="settings-analytics" defaultValue={settings.analyticsCode} />
                                            </div>
                                            <div className="form-group">
                                                <label>Google Maps Integration Link</label>
                                                <input type="text" id="settings-maps" defaultValue={settings.googleMaps} />
                                            </div>
                                            <div className="form-grid mt-2">
                                                <div className="form-group">
                                                    <label>Email Address</label>
                                                    <input type="text" id="settings-email" defaultValue={settings.email} />
                                                </div>
                                                <div className="form-group">
                                                    <label>Phone Contact</label>
                                                    <input type="text" id="settings-phone" defaultValue={settings.phone} />
                                                </div>
                                                <div className="form-group">
                                                    <label>Address Location</label>
                                                    <input type="text" id="settings-address" defaultValue={settings.address} />
                                                </div>
                                            </div>
                                            <div className="form-grid mt-2">
                                                <div className="form-group">
                                                    <label>Facebook Link</label>
                                                    <input type="text" id="settings-facebook" defaultValue={settings.facebook} />
                                                </div>
                                                <div className="form-group">
                                                    <label>Instagram Link</label>
                                                    <input type="text" id="settings-instagram" defaultValue={settings.instagram} />
                                                </div>
                                                <div className="form-group">
                                                    <label>TikTok Link</label>
                                                    <input type="text" id="settings-tiktok" defaultValue={settings.tiktok} />
                                                </div>
                                            </div>
                                            <div className="form-group mt-4">
                                                <label className="toggle-container">
                                                    <input type="checkbox" id="settings-maintenance" defaultChecked={settings.maintenanceMode} />
                                                    <span className="toggle-slider"></span>
                                                    Enable Maintenance mode lockout
                                                </label>
                                            </div>
                                        </form>
                                    </div>

                                    <div className="glass-panel p-6 flex flex-col justify-between h-96">
                                        <div>
                                            <h3>System Backup Operations</h3>
                                            <p className="text-xs text-muted mt-2 leading-relaxed">Export or restore website content, including the homepage photo selection. Account records, applications, inbox messages and binary media are outside this export.</p>
                                        </div>
                                        <div className="space-y-4">
                                            <button className="btn-secondary w-full" onClick={() => void runAction(handleBackupExport)}><Download className="w-4 h-4 mr-2 inline" /> Export JSON DB Backup</button>
                                            <button className="btn-secondary w-full" onClick={() => document.getElementById('backup-import-react')?.click()}><Upload className="w-4 h-4 mr-2 inline" /> Restore Backup File</button>
                                            <input type="file" id="backup-import-react" accept=".json" className="hidden" onChange={handleBackupImport} />
                                            <hr className="border-white/5" />
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* TAB: ACTIVITY LOGS */}
                        {activeTab === 'logs' && (
                            <section className="tab-pane active">
                                <div className="content-header">
                                    <div>
                                        <h1>System Audit Activity Logs</h1>
                                        <p className="subtitle">Review log histories, login audits, and content updates streams.</p>
                                    </div>
                                    <div className="header-actions">
                                        {activeUser.role === 'Super Admin' && <button className="btn-secondary btn-danger" onClick={() => {
                                            setModalConfirm({
                                                open: true,
                                                title: 'Clear Audit Logs',
                                                message: 'Are you sure you want to permanently clear all CMS activity log histories?',
                                                onConfirm: async () => {
                                                    await clearAllActivityLogs(activityLogs);
                                                    triggerToast('Audit histories cleared.', 'success');
                                                }
                                            });
                                        }}><Trash2 className="w-4 h-4 mr-1 inline" /> Clear Logs</button>}
                                    </div>
                                </div>

                                <div className="glass-panel p-6">
                                    <div className="mb-4 relative">
                                        <Search className="absolute left-3 top-2.5 text-muted w-4" />
                                        <input type="text" placeholder="Search logs by action, administrator name..." value={logsSearch} onChange={e => setLogsSearch(e.target.value)} className="pl-10" />
                                    </div>
                                    <div className="table-wrapper">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>Timestamp</th>
                                                    <th>Administrator Name</th>
                                                    <th>Assigned Role</th>
                                                    <th>Action Action</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {activityLogs.filter(l => l.user.toLowerCase().includes(logsSearch.toLowerCase()) || l.action.toLowerCase().includes(logsSearch.toLowerCase())).map(l => (
                                                    <tr key={l.id}>
                                                        <td><code>{l.time}</code></td>
                                                        <td><strong>{l.user}</strong></td>
                                                        <td><span className="member-badge badge-approved text-[10px]">{l.role}</span></td>
                                                        <td>{l.action}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </section>
                        )}
                    </div>
                </main>

                {/* ------------------------------------------------------
                    GLOBAL DIALOGS, MODALS & BACKDROPS
                ------------------------------------------------------ */}

                {/* Modal Backdrop overlay */}
                {(modalCategory.open || modalEvent.open || modalGallery.open || modalTeam.open || modalAnnouncement.open || modalUser.open || modalMembership.open || modalReply.open || modalConfirm.open || modalProfile || modalChangePass) && (
                    <div className="modal-backdrop active" onClick={handleBackdropClick}></div>
                )}

                {/* 1. Modal Category */}
                {modalCategory.open && (
                    <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                        <div className="modal-header">
                            <h3>{modalCategory.cat ? 'Edit Category' : 'Create Category'}</h3>
                            <button onClick={() => setModalCategory({ open: false, cat: null })}><X /></button>
                        </div>
                        <form onSubmit={event => { event.preventDefault(); void runAction(() => handleCategorySubmit(event)); }} className="modal-form">
                            <input type="hidden" id="cat-field-id" defaultValue={modalCategory.cat?.id || ''} />
                            <div className="form-group">
                                <label>Category Title</label>
                                <input type="text" id="cat-field-title" defaultValue={modalCategory.cat?.title || ''} required />
                            </div>
                            <div className="form-group">
                                <label>FontAwesome Icon class</label>
                                <input type="text" id="cat-field-icon" defaultValue={modalCategory.cat?.icon || 'fas fa-tag'} required />
                            </div>
                            <div className="form-group">
                                <label>Category Description</label>
                                <textarea id="cat-field-desc" defaultValue={modalCategory.cat?.description || ''} required></textarea>
                            </div>
                            <div className="form-group">
                                <label>Sort order</label>
                                <input type="number" id="cat-field-order" defaultValue={modalCategory.cat?.displayOrder || 1} required />
                            </div>
                            <div className="form-group">
                                <label className="toggle-container">
                                    <input type="checkbox" id="cat-field-enabled" defaultChecked={modalCategory.cat ? modalCategory.cat.enabled : true} />
                                    <span className="toggle-slider"></span>
                                    Enable Category Display
                                </label>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setModalCategory({ open: false, cat: null })}>Cancel</button>
                                <button type="submit" className="btn-primary" disabled={pending}>Save Category</button>
                            </div>
                        </form>
                    </div>
                )}

                {/* 2. Modal Event */}
                {modalEvent.open && (
                    <div className="admin-modal glass-panel modal-lg active" style={{ display: 'flex' }}>
                        <div className="modal-header">
                            <h3>{modalEvent.event ? 'Edit Performance Event' : 'Create Performance Event'}</h3>
                            <button onClick={() => setModalEvent({ open: false, event: null })}><X /></button>
                        </div>
                        <form onSubmit={event => { event.preventDefault(); void runAction(() => handleEventSubmit(event)); }} className="modal-form">
                            <input type="hidden" id="event-field-id" defaultValue={modalEvent.event?.id || ''} />
                            <div className="form-grid">
                                <div className="form-group span-2">
                                    <label>Event Title</label>
                                    <input type="text" id="event-field-title" defaultValue={modalEvent.event?.title || ''} required />
                                </div>
                                <div className="form-group">
                                    <label>Art Category</label>
                                    <select id="event-field-category" defaultValue={modalEvent.event?.category || 'music'} required>
                                        {categories.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                                    </select>
                                </div>
                                <div className="form-group span-3">
                                    <label>Description</label>
                                    <textarea id="event-field-desc" defaultValue={modalEvent.event?.description || ''} rows={3} required></textarea>
                                </div>
                                <div className="form-group">
                                    <label>Banner image URL</label>
                                    <input type="text" id="event-field-banner" defaultValue={modalEvent.event?.banner || ''} />
                                </div>
                                <div className="form-group">
                                    <label>Venue Location</label>
                                    <input type="text" id="event-field-venue" defaultValue={modalEvent.event?.venue || ''} required />
                                </div>
                                <div className="form-group">
                                    <label>Event Date</label>
                                    <input type="date" id="event-field-date" defaultValue={modalEvent.event?.date || ''} required />
                                </div>
                                <div className="form-group">
                                    <label>Start time</label>
                                    <input type="time" id="event-field-time" defaultValue={modalEvent.event?.time || ''} required />
                                </div>
                                <div className="form-group">
                                    <label>Organizer</label>
                                    <input type="text" id="event-field-organizer" defaultValue={modalEvent.event?.organizer || ''} />
                                </div>
                                <div className="form-group">
                                    <label>Guest Artists</label>
                                    <input type="text" id="event-field-artists" defaultValue={modalEvent.event?.guestArtists || ''} />
                                </div>
                                <div className="form-group">
                                    <label>Max Participants</label>
                                    <input type="number" id="event-field-max" defaultValue={modalEvent.event?.maxParticipants || 500} />
                                </div>
                                <div className="form-group">
                                    <label>Registration Ticket link</label>
                                    <input type="text" id="event-field-link" defaultValue={modalEvent.event?.registrationLink || '#'} />
                                </div>
                                <div className="form-group">
                                    <label>Status</label>
                                    <select id="event-field-status" defaultValue={modalEvent.event?.status || 'published'} required>
                                        <option value="published">Published</option>
                                        <option value="scheduled">Scheduled</option>
                                        <option value="draft">Draft</option>
                                        <option value="archived">Archived</option>
                                    </select>
                                </div>
                                <div className="form-group span-3 flex gap-6 mt-2">
                                    <label className="toggle-container">
                                        <input type="checkbox" id="event-field-featured" defaultChecked={modalEvent.event?.featured || false} />
                                        <span className="toggle-slider"></span>
                                        Featured Event
                                    </label>
                                    <label className="toggle-container">
                                        <input type="checkbox" id="event-field-timer" defaultChecked={modalEvent.event?.countdownTimer || false} />
                                        <span className="toggle-slider"></span>
                                        Countdown Timer
                                    </label>
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setModalEvent({ open: false, event: null })}>Cancel</button>
                                <button type="submit" className="btn-primary" disabled={pending}>Save Event</button>
                            </div>
                        </form>
                    </div>
                )}

                {/* 3. Modal Gallery properties */}
                {modalGallery.open && (
                    <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                        <div className="modal-header">
                            <h3>Edit Gallery Media details</h3>
                            <button onClick={() => setModalGallery({ open: false, item: null })}><X /></button>
                        </div>
                        <form onSubmit={event => { event.preventDefault(); void runAction(() => handleGallerySubmit(event)); }} className="modal-form">
                            <input type="hidden" id="gallery-field-id" defaultValue={modalGallery.item.id} />
                            <div className="gallery-preview-box mb-4">
                                <img src={modalGallery.item.src} className="modal-image-preview" alt="preview" />
                            </div>
                            <div className="form-group">
                                <label>Caption Title</label>
                                <input type="text" id="gallery-field-title" defaultValue={modalGallery.item.title} required />
                            </div>
                            <div className="form-group">
                                <label>Category</label>
                                <select id="gallery-field-category" defaultValue={modalGallery.item.category} required>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Aspect ratio layout size</label>
                                <select id="gallery-field-size" defaultValue={modalGallery.item.size || ''}>
                                    <option value="">Normal Aspect (Square)</option>
                                    <option value="size-tall">Tall aspect (Portrait)</option>
                                    <option value="size-wide">Wide aspect (Landscape)</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Description detail</label>
                                <textarea id="gallery-field-desc" defaultValue={modalGallery.item.desc || ''} required></textarea>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setModalGallery({ open: false, item: null })}>Cancel</button>
                                <button type="submit" className="btn-primary" disabled={pending}>Save details</button>
                            </div>
                        </form>
                    </div>
                )}

                {/* 4. Modal Team Member */}
                {modalTeam.open && (
                    <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                        <div className="modal-header">
                            <h3>{modalTeam.member ? 'Edit Member Profile' : 'Add Team Member'}</h3>
                            <button onClick={() => setModalTeam({ open: false, member: null })}><X /></button>
                        </div>
                        <form onSubmit={event => { event.preventDefault(); void runAction(() => handleTeamSubmit(event)); }} className="modal-form">
                            <input type="hidden" id="team-field-id" defaultValue={modalTeam.member?.id || ''} />
                            <div className="form-group">
                                <label>Full Name</label>
                                <input type="text" id="team-field-name" defaultValue={modalTeam.member?.name || ''} required />
                            </div>
                            <div className="form-group">
                                <label>Assigned Position Role</label>
                                <select id="team-field-role" defaultValue={modalTeam.member?.role || 'Committee Member'} required>
                                    <option value="President">President</option>
                                    <option value="Vice President">Vice President</option>
                                    <option value="Secretary">Secretary</option>
                                    <option value="Assistant Secretary">Assistant Secretary</option>
                                    <option value="Treasurer">Treasurer</option>
                                    <option value="Editor">Editor</option>
                                    <option value="Event Coordinates">Event Coordinator</option>
                                    <option value="Committee Member">Committee Member</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Photo URL / Path</label>
                                <input type="text" id="team-field-photo" defaultValue={modalTeam.member?.image || ''} placeholder="ASSETS/images/p.jpeg" />
                            </div>
                            <div className="form-group">
                                <label>Manifesto Biography</label>
                                <textarea id="team-field-bio" defaultValue={modalTeam.member?.bio || ''} required rows={3}></textarea>
                            </div>
                            <div className="form-group">
                                <label>Email Address</label>
                                <input type="email" id="team-field-email" defaultValue={modalTeam.member?.email || ''} required />
                            </div>
                            <div className="form-group">
                                <label>Phone Contact</label>
                                <input type="text" id="team-field-phone" defaultValue={modalTeam.member?.phone || ''} />
                            </div>
                            <div className="form-group">
                                <label>LinkedIn Url</label>
                                <input type="text" id="team-field-linkedin" defaultValue={modalTeam.member?.linkedin || '#'} />
                            </div>
                            <div className="form-group">
                                <label>Instagram Url</label>
                                <input type="text" id="team-field-instagram" defaultValue={modalTeam.member?.instagram || '#'} />
                            </div>
                            <div className="form-group">
                                <label>Twitter/X Url</label>
                                <input type="text" id="team-field-twitter" defaultValue={modalTeam.member?.twitter || '#'} />
                            </div>
                            <div className="form-group">
                                <label>Sort order</label>
                                <input type="number" id="team-field-order" defaultValue={modalTeam.member?.displayOrder || 1} required />
                            </div>
                            <div className="form-group">
                                <label className="toggle-container">
                                    <input type="checkbox" id="team-field-active" defaultChecked={modalTeam.member ? modalTeam.member.active : true} />
                                    <span className="toggle-slider"></span>
                                    Active Directory status
                                </label>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setModalTeam({ open: false, member: null })}>Cancel</button>
                                <button type="submit" className="btn-primary" disabled={pending}>Save Member</button>
                            </div>
                        </form>
                    </div>
                )}

                {/* 5. Modal Announcement notice */}
                {modalAnnouncement.open && (
                    <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                        <div className="modal-header">
                            <h3>{modalAnnouncement.notice ? 'Edit Notice' : 'Post Announcement'}</h3>
                            <button onClick={() => setModalAnnouncement({ open: false, notice: null })}><X /></button>
                        </div>
                        <form onSubmit={event => { event.preventDefault(); void runAction(() => handleAnnouncementSubmit(event)); }} className="modal-form">
                            <input type="hidden" id="ann-field-id" defaultValue={modalAnnouncement.notice?.id || ''} />
                            <div className="form-group">
                                <label>Notice title</label>
                                <input type="text" id="ann-field-title" defaultValue={modalAnnouncement.notice?.title || ''} required />
                            </div>
                            <div className="form-group">
                                <label>Content details</label>
                                <textarea id="ann-field-content" defaultValue={modalAnnouncement.notice?.content || ''} rows={4} required></textarea>
                            </div>
                            <div className="form-group">
                                <label>Featured Image URL</label>
                                <input type="text" id="ann-field-image" defaultValue={modalAnnouncement.notice?.image || ''} />
                            </div>
                            <div className="form-grid">
                                <div className="form-group">
                                    <label>Publish Date</label>
                                    <input type="date" id="ann-field-publish" defaultValue={modalAnnouncement.notice?.publishDate || ''} required />
                                </div>
                                <div className="form-group">
                                    <label>Expiry Date</label>
                                    <input type="date" id="ann-field-expiry" defaultValue={modalAnnouncement.notice?.expiryDate || ''} required />
                                </div>
                            </div>
                            <div className="form-group flex gap-6 mt-2">
                                <label className="toggle-container">
                                    <input type="checkbox" id="ann-field-pinned" defaultChecked={modalAnnouncement.notice?.pinned || false} />
                                    <span className="toggle-slider"></span>
                                    Pin notice to top
                                </label>
                                <label className="toggle-container">
                                    <input type="checkbox" id="ann-field-scheduled" defaultChecked={modalAnnouncement.notice?.scheduled || false} />
                                    <span className="toggle-slider"></span>
                                    Scheduled publish
                                </label>
                            </div>
                            <div className="form-group">
                                <label>Visibility status</label>
                                <select id="ann-field-status" defaultValue={modalAnnouncement.notice?.status || 'published'} required>
                                    <option value="published">Visible (Live)</option>
                                    <option value="draft">Draft (Hidden)</option>
                                </select>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setModalAnnouncement({ open: false, notice: null })}>Cancel</button>
                                <button type="submit" className="btn-primary" disabled={pending}>Save Announcement</button>
                            </div>
                        </form>
                    </div>
                )}

                {/* 6. Modal Create User */}
                {modalUser.open && (
                    <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                        <div className="modal-header">
                            <h3>Add Administrator Login</h3>
                            <button onClick={() => setModalUser({ open: false })}><X /></button>
                        </div>
                        <form onSubmit={e => {
                            e.preventDefault();
                            const form = e.currentTarget;
                            void runAction(async () => {
                            const username = (form.querySelector('#user-username') as HTMLInputElement).value.trim();
                            const name = (form.querySelector('#user-name') as HTMLInputElement).value.trim();
                            const email = (form.querySelector('#user-email') as HTMLInputElement).value.trim();
                            const role = (form.querySelector('#user-role') as HTMLSelectElement).value;
                            const password = (form.querySelector('#user-pass') as HTMLInputElement).value;

                            await registerAdmin({ username, password, name, role, email });
                            triggerToast(`Account for "${name}" registered.`, 'success');
                            setModalUser({ open: false });
                        });
                    }} className="modal-form">
                        <div className="form-group">
                            <label>Username</label>
                            <input type="text" id="user-username" required placeholder="e.g. content_director" />
                        </div>
                        <div className="form-group">
                            <label>Full name</label>
                            <input type="text" id="user-name" required placeholder="e.g. Pam Beesly" />
                        </div>
                        <div className="form-group">
                            <label>Email Address</label>
                            <input type="email" id="user-email" required placeholder="name@scuartcircle.org" />
                        </div>
                        <div className="form-group">
                            <label>Permission Role</label>
                            <select id="user-role" defaultValue="Gallery Manager" required>
                                <option value="Super Admin">Super Admin</option>
                                <option value="Admin">Admin</option>
                                <option value="Editor">Editor</option>
                                <option value="Event Manager">Event Manager</option>
                                <option value="Gallery Manager">Gallery Manager</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Login Password</label>
                            <input type="password" id="user-pass" autoComplete="new-password" minLength={12} maxLength={128} required placeholder="••••••••" />
                        </div>
                        <div className="modal-actions">
                            <button type="button" className="btn-secondary" onClick={() => setModalUser({ open: false })}>Cancel</button>
                            <button type="submit" className="btn-primary" disabled={pending}>Register Account</button>
                        </div>
                    </form>
                </div>
            )}

            {/* 7. Modal View Membership detail */}
            {modalMembership.open && modalMembership.applicant && (
                <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                    <div className="modal-header">
                        <h3>Applicant: {modalMembership.applicant.name}</h3>
                        <button onClick={() => setModalMembership({ open: false, applicant: null })}><X /></button>
                    </div>
                    <div className="modal-body space-y-3">
                        <div className="detail-grid">
                            <span className="detail-label">Email Address</span><span className="detail-val">{modalMembership.applicant.email}</span>
                            <span className="detail-label">Phone Contact</span><span className="detail-val">{modalMembership.applicant.phone}</span>
                            <span className="detail-label">Category area</span><span className="detail-val text-gold font-bold uppercase">{modalMembership.applicant.artCategory}</span>
                            <span className="detail-label">Experience</span><span className="detail-val">{modalMembership.applicant.experience}</span>
                            <span className="detail-label">Submitted year</span><span className="detail-val">{modalMembership.applicant.year}</span>
                            <span className="detail-label">Status</span><span className="detail-val"><span className="member-badge badge-pending">{modalMembership.applicant.status.toUpperCase()}</span></span>
                        </div>
                        <div className="detail-bio-box">
                            <strong>Manifesto/Intent statement:</strong><br />
                            "{modalMembership.applicant.bio}"
                        </div>
                    </div>
                    <div className="modal-actions">
                        <button className="btn-secondary" onClick={() => setModalMembership({ open: false, applicant: null })}>Cancel</button>
                        {modalMembership.applicant.status === 'pending' && (
                            <>
                                <button className="btn-secondary btn-danger" disabled={pending} onClick={() => void runAction(() => handleMembershipStatus(modalMembership.applicant.id, modalMembership.applicant.name, 'rejected'))}><X className="w-3.5 mr-1" /> Reject</button>
                                <button className="btn-primary" disabled={pending} onClick={() => void runAction(() => handleMembershipStatus(modalMembership.applicant.id, modalMembership.applicant.name, 'approved'))}><Check className="w-3.5 mr-1" /> Approve Applicant</button>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* 8. Modal Reply Contact Message */}
            {modalReply.open && modalReply.msg && (
                <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                    <div className="modal-header">
                        <h3>Reply to {modalReply.msg.name}</h3>
                        <button onClick={() => setModalReply({ open: false, msg: null })}><X /></button>
                    </div>
                    <form onSubmit={handleReplyMessageSubmit} className="modal-form">
                        <div className="form-group">
                            <label>To</label>
                            <input type="text" id="reply-to-email-react" defaultValue={modalReply.msg.email} readOnly className="opacity-70 bg-black/20" />
                        </div>
                        <div className="form-group">
                            <label>Subject</label>
                            <input type="text" id="reply-subject-react" defaultValue="Re: SCU ArtCircle feedback inquiry" required />
                        </div>
                        <div className="form-group">
                            <label>Response Content</label>
                            <textarea id="reply-content-react" rows={5} defaultValue={`Dear ${modalReply.msg.name},\n\nThank you for reaching out to SCU ArtCircle. Regarding your query:\n\n[Response here]\n\nBest regards,\nSCU ArtCircle Management`} required></textarea>
                        </div>
                        <div className="modal-actions">
                            <button type="button" className="btn-secondary" onClick={() => setModalReply({ open: false, msg: null })}>Cancel</button>
                            <button type="submit" className="btn-primary">Open email draft</button>
                        </div>
                    </form>
                </div>
            )}

            {/* 9. Modal Confirm Generic Dialog */}
            {modalConfirm.open && (
                <div className="admin-modal glass-panel confirmation-dialog active" style={{ display: 'flex', zIndex: 1002 }}>
                    <div className="modal-header">
                        <h3>{modalConfirm.title}</h3>
                        <button onClick={() => setModalConfirm({ open: false, title: '', message: '', onConfirm: null })}><X /></button>
                    </div>
                    <div className="modal-body">
                        <p className="text-sm opacity-90 leading-relaxed">{modalConfirm.message}</p>
                    </div>
                    <div className="modal-actions">
                        <button className="btn-secondary" onClick={() => setModalConfirm({ open: false, title: '', message: '', onConfirm: null })}>Cancel</button>
                        <button className="btn-primary btn-danger" disabled={pending} onClick={() => void runAction(async () => {
                                await modalConfirm.onConfirm?.();
                                setModalConfirm({ open: false, title: '', message: '', onConfirm: null });
                            })}>Yes, Confirm</button>
                        </div>
                    </div>
                )}

                {/* 10. Modal Profile Settings */}
                {modalProfile && (
                    <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                        <div className="modal-header">
                            <h3>Profile Settings</h3>
                            <button onClick={() => setModalProfile(false)}><X /></button>
                        </div>
                        <form onSubmit={e => {
                            e.preventDefault();
                            const form = e.currentTarget;
                            void runAction(async () => {
                            const name = (form.querySelector('#profile-name') as HTMLInputElement).value.trim();
                            await updateDocument('users', activeUser.uid, { name });
                            triggerToast('Profile updated.', 'success');
                            setModalProfile(false);
                        });
                    }} className="modal-form">
                        <div className="profile-avatar-upload mb-4 flex flex-col items-center">
                            <img src={activeUser.avatar} className="w-20 h-20 rounded-full border border-gold" alt="avatar" />
                        </div>
                        <div className="form-group">
                            <label>Full name</label>
                            <input type="text" id="profile-name" defaultValue={activeUser.name} maxLength={100} required />
                        </div>
                        <div className="form-group">
                            <label>Email Address</label>
                            <input type="email" id="profile-email" value={activeUser.email} readOnly />
                        </div>
                        <div className="modal-actions">
                            <button type="button" className="btn-secondary" onClick={() => setModalProfile(false)}>Cancel</button>
                            <button type="submit" className="btn-primary" disabled={pending}>Update Profile</button>
                        </div>
                    </form>
                </div>
            )}

            {/* 11. Modal Change Password */}
            {modalChangePass && (
                <div className="admin-modal glass-panel active" style={{ display: 'flex' }}>
                    <div className="modal-header">
                        <h3>Change Password</h3>
                        <button onClick={() => setModalChangePass(false)}><X /></button>
                    </div>
                    <form onSubmit={e => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        void runAction(async () => {
                            const current = (form.querySelector('#change-pass-current') as HTMLInputElement).value;
                            const newPass = (form.querySelector('#change-pass-new') as HTMLInputElement).value;
                            const confirmPass = (form.querySelector('#change-pass-confirm') as HTMLInputElement).value;

                            if (newPass !== confirmPass) {
                                triggerToast('New passwords do not match.', 'error');
                                return;
                            }

                            await changePassword(current, newPass);
                            triggerToast('Password updated successfully.', 'success');
                            setModalChangePass(false);
                            writeLog(activeUser.name, activeUser.role, 'updated admin login password credentials');
                        });
                    }} className="modal-form">
                        <div className="form-group">
                            <label>Current Password</label>
                            <input type="password" id="change-pass-current" autoComplete="current-password" required placeholder="••••••••" />
                        </div>
                        <div className="form-group">
                            <label>New Password</label>
                            <input type="password" id="change-pass-new" autoComplete="new-password" minLength={12} maxLength={128} required placeholder="••••••••" />
                        </div>
                        <div className="form-group">
                            <label>Confirm New Password</label>
                            <input type="password" id="change-pass-confirm" autoComplete="new-password" minLength={12} maxLength={128} required placeholder="••••••••" />
                        </div>
                        <div className="modal-actions">
                            <button type="button" className="btn-secondary" onClick={() => setModalChangePass(false)}>Cancel</button>
                            <button type="submit" className="btn-primary" disabled={pending}>Update Password</button>
                        </div>
                    </form>
                </div>
            )}

            {/* Toasts Notifications list renderer */}
            <div className="admin-toast-container" role="status" aria-live="polite">
                {toasts.map(t => (
                    <div key={t.id} className={`admin-toast show toast-${t.type}`}>
                        {t.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : t.type === 'error' ? <AlertTriangle className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
                        <span>{t.message}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
