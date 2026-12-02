/**
 * Document type guidance for sales reps uploading KYC on behalf of partners.
 */
/** Fallback labels when Settings catalog has not loaded yet. */
export const KYC_DOCUMENT_TYPES = [
  { value: 'CNIC', label: 'CNIC / National ID' },
  { value: 'NTN', label: 'NTN Certificate' },
  { value: 'FBR_STRN', label: 'FBR / STRN Registration' },
  { value: 'SHOP_PHOTO', label: 'Shop / Business Photo' },
  { value: 'BANK_DETAILS', label: 'Bank Account Proof' },
  { value: 'TRADE_LICENSE', label: 'Trade License' },
  { value: 'LETTER_HEAD', label: 'Letter Head' },
  { value: 'OTHER', label: 'Other Supporting Document' },
];

export const KYC_DOCUMENT_GUIDE = {
  CNIC: {
    title: 'CNIC / National ID',
    summary: 'Clear scan or photo of the partner\'s CNIC (front and back if one file, or upload twice as CNIC).',
    tips: ['Must be readable — no blur or glare', 'Name and CNIC number must match application', 'JPEG, PNG, or PDF'],
    accept: 'image/jpeg,image/png,image/webp,application/pdf',
  },
  NTN: {
    title: 'NTN Certificate',
    summary: 'FBR NTN registration certificate for the business entity.',
    tips: ['Issued by FBR', 'Business name should match company on application', 'PDF preferred'],
    accept: 'image/jpeg,image/png,application/pdf',
  },
  FBR_STRN: {
    title: 'FBR / STRN',
    summary: 'Sales tax registration (STRN) or FBR filer status document.',
    tips: ['Required for GST-registered partners', 'PDF or clear photo'],
    accept: 'image/jpeg,image/png,application/pdf',
  },
  SHOP_PHOTO: {
    title: 'Shop / Business Photo',
    summary: 'Photo of the partner\'s shop, warehouse, or business premises.',
    tips: ['Recent photo showing signage if available', 'Used for field verification'],
    accept: 'image/jpeg,image/png,image/webp',
  },
  BANK_DETAILS: {
    title: 'Bank Account Proof',
    summary: 'Cancelled cheque, bank letter, or account statement showing IBAN/account title.',
    tips: ['Account title should match business or partner name', 'IBAN visible if available'],
    accept: 'image/jpeg,image/png,application/pdf',
  },
  TRADE_LICENSE: {
    title: 'Trade License',
    summary: 'Municipal or provincial trade / business license.',
    tips: ['Must be valid (not expired)', 'PDF or scan'],
    accept: 'image/jpeg,image/png,application/pdf',
  },
  LETTER_HEAD: {
    title: 'Letter Head',
    summary: 'Company letterhead on official stationery.',
    tips: ['Must show business name and address', 'PDF or clear scan preferred'],
    accept: 'image/jpeg,image/png,application/pdf',
  },
  OTHER: {
    title: 'Other Document',
    summary: 'Any additional supporting document requested during review.',
    tips: ['Add a note in KYC state transition if context is needed'],
    accept: 'image/jpeg,image/png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
};

export const KYC_UPLOAD_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,.doc,.docx';
