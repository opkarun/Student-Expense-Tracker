// Images stored in an array and accessed by components
export const APP_IMAGES = [
  {
    id: "brand-logo",
    src: "/assets/logo.svg",
    alt: "Student Expense Tracker logo",
    className: "brand-logo",
  },
  {
    id: "favicon-svg",
    src: "/favicon.svg",
    alt: "SpendSmart icon",
  },
  {
    id: "favicon-32",
    src: "/favicon-32x32.png",
    alt: "SpendSmart icon 32x32",
  },
  {
    id: "favicon-16",
    src: "/favicon-16x16.png",
    alt: "SpendSmart icon 16x16",
  },
  {
    id: "apple-touch-icon",
    src: "/apple-touch-icon.png",
    alt: "SpendSmart touch icon",
  },
  {
    id: "user-avatar-template",
    baseUrl: "https://api.dicebear.com/7.x/notionists/svg?seed=",
    alt: "User avatar",
    className: "user-avatar",
  },
];

export function getImageById(id) {
  return APP_IMAGES.find((img) => img.id === id) || APP_IMAGES[0];
}

export function getAvatarFromImages(displayName) {
  const entry = APP_IMAGES.find((img) => img.id === "user-avatar-template");
  const base = entry ? entry.baseUrl : "https://api.dicebear.com/7.x/notionists/svg?seed=";
  return `${base}${encodeURIComponent(displayName)}`;
}
