'use client';

import { FaWhatsapp } from 'react-icons/fa';
import { SiGmail, SiGoogledocs, SiGooglesheets } from 'react-icons/si';

// Brand marks stay true to their real brand colors even in the light theme
// (standard practice for recognizable logos). WhatsApp green is the single
// allowed exception to the palette per the product spec.

export default function IntegrationIcon({ id, className = 'h-5 w-5' }) {
    switch (id) {
        case 'whatsapp':
            return <FaWhatsapp className={className} style={{ color: '#25D366' }} />;
        case 'sheets':
            return <SiGooglesheets className={className} style={{ color: '#34A853' }} />;
        case 'docs':
            return <SiGoogledocs className={className} style={{ color: '#4285F4' }} />;
        case 'gmail':
            return <SiGmail className={className} style={{ color: '#EA4335' }} />;
        default:
            return <FaWhatsapp className={className} style={{ color: '#25D366' }} />;
    }
}
