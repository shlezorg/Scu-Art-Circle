export const DEFAULT_SETTINGS = {
    websiteName: 'SCU ArtCircle',
    logo: 'ASSETS/logos/logo.jpg',
    favicon: '/favicon.svg',
    footerText: '© 2026 SCU ArtCircle. All rights reserved. Created with ♥ for creativity.',
    email: 'info@scuartcircle.org',
    phone: '',
    address: 'SCU Campus, Main Creative Center, Room 402',
    googleMaps: 'https://maps.google.com/?q=SCU+Campus',
    facebook: '#',
    instagram: '#',
    tiktok: '#',
    seoTitle: 'SCU ArtCircle - Where Creativity Takes The Stage',
    seoDescription: 'A creative community celebrating music, dance, visual arts, and literature at SCU.',
    metaKeywords: 'SCU, Art, Circle, Music, Dance, Drama, Visual Arts, Creative Community',
    openGraphImage: 'ASSETS/images/Singers.svg',
    analyticsCode: 'UA-XXXXX-Y',
    maintenanceMode: false
};

export const DEFAULT_HERO = {
    logoUrl: 'ASSETS/logos/logo.jpg',
    videoUrl: 'ASSETS/videos/HeroVideo.webm',
    videoFallbackUrl: 'ASSETS/videos/HeroVideo.mov',
    title: 'Where Creativity',
    titleHighlight: 'Stage.',
    description: 'From soulful melodies to powerful performances, we bring ideas to life.',
    primaryButtonText: 'Upcoming Events',
    primaryButtonLink: '#events',
    secondaryButtonText: 'Explore Gallery',
    secondaryButtonLink: '#gallery',
    facebookLink: '#',
    instagramLink: '#',
    tiktokLink: '#',
    avatars: [
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150&q=80',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150&q=80',
        'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&h=150&q=80'
    ],
    avatarText: 'A creative community celebrating music, dance, and visual arts.',
    upcomingEventCard: {
        title: 'Swara 2026',
        subtitle: 'Coming Soon',
        link: '#events'
    },
    joinCard: {
        title: 'Join Our Community',
        buttonText: 'Become a Member',
        link: '#contact'
    },
    visibility: {
        logo: true,
        avatars: true,
        socials: true,
        upcomingCard: true,
        joinCard: true
    }
};

export const DEFAULT_ABOUT = {
    tag: 'OUR STORY',
    heading: 'Built on Creativity, Driven by Community',
    description: 'Founded with a vision to create a vibrant space for artistic expression, ArtCircle has grown into a creative hub where ideas come to life and talents shine.',
    buttonText: 'Learn More',
    buttonLink: '#',
    largeCardImage: 'ASSETS/images/Singers.svg',
    largeCardOverlayText: 'Dance. Express. Inspire.',
    largeCardLink: '#',
    slides: [
        { id: 1, image: 'ASSETS/images/Dancing girls.svg', title: 'Music', description: 'Creating unforgettable experiences through rhythm and melody.' },
        { id: 2, image: 'ASSETS/images/Awurudu Dramaa.jfif', title: 'Drama', description: 'Bringing stories to life through emotion, expression, and performance.' },
        { id: 3, image: 'ASSETS/images/Awurudu Dance.jpg', title: 'Dance', description: 'Expressing creativity through movement, energy, and passion.' },
        { id: 4, image: 'ASSETS/images/Visual Art.jpg', title: 'Visual Arts', description: 'From colors to concepts, we turn imagination into masterpieces.' }
    ],
    mission: {
        logoUrl: 'ASSETS/logos/Art circle logo.PNG',
        tag: 'OUR MISSION',
        heading: 'Empowering Artists. Enriching Lives.',
        description: 'We aim to nurture creativity, encourage collaboration, and provide opportunities for every artist to grow.',
        communityImage: 'ASSETS/images/Community.JPG'
    },
    stats: [
        { icon: 'fas fa-users', number: '500+', label: 'Active Members' },
        { icon: 'fas fa-music', number: '50+', label: 'Events Organized' },
        { icon: 'fas fa-trophy', number: '20+', label: 'Achievements' }
    ]
};
