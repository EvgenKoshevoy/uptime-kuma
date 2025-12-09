import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

// Import translation files
// For now, we'll use English as default
// TODO: Import all language files from /src/lang/
const resources = {
  en: {
    translation: {
      // Common
      'save': 'Save',
      'cancel': 'Cancel',
      'delete': 'Delete',
      'edit': 'Edit',
      'add': 'Add',
      'name': 'Name',
      'description': 'Description',
      'type': 'Type',
      'url': 'URL',
      'status': 'Status',
      'loading': 'Loading...',
      'error': 'Error',
      'success': 'Success',

      // Dashboard
      'dashboard': 'Dashboard',
      'monitors': 'Monitors',
      'add_monitor': 'Add Monitor',
      'no_monitors': 'No Monitors',
      'no_monitors_desc': 'Get started by adding your first monitor',

      // Monitor
      'monitor_name': 'Monitor Name',
      'monitor_type': 'Monitor Type',
      'monitor_url': 'URL',
      'monitor_interval': 'Heartbeat Interval',
      'monitor_active': 'Active',
      'monitor_status_up': 'Up',
      'monitor_status_down': 'Down',
      'monitor_status_pending': 'Pending',
      'monitor_status_maintenance': 'Maintenance',

      // Types
      'http': 'HTTP(s)',
      'ping': 'Ping',
      'tcp': 'TCP Port',
      'dns': 'DNS',

      // Auth
      'login': 'Login',
      'logout': 'Logout',
      'username': 'Username',
      'password': 'Password',
      'login_to_uptime_kuma': 'Login to Uptime Kuma',
      'enter_credentials': 'Enter your credentials to access the dashboard',

      // Setup
      'setup': 'Setup',
      'setup_uptime_kuma': 'Setup Uptime Kuma',
      'create_admin_account': 'Create your admin account to get started',
      'confirm_password': 'Confirm Password',
      'create_account': 'Create Account',

      // Settings
      'settings': 'Settings',
      'general': 'General',
      'notifications': 'Notifications',
      'security': 'Security',
      'about': 'About',

      // Status Page
      'status_page': 'Status Page',
      'all_systems_operational': 'All Systems Operational',
      'operational': 'Operational',

      // Errors
      'page_not_found': 'Page Not Found',
      'page_not_found_desc': "The page you are looking for doesn't exist or has been moved.",
      'go_to_dashboard': 'Go to Dashboard',
    },
  },
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    debug: process.env.NODE_ENV === 'development',

    interpolation: {
      escapeValue: false, // React already safes from xss
    },

    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  })

export default i18n
