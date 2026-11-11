import ProfileForm from "@/components/profile-form";

export const metadata = { title: "Profile", robots: { index: false, follow: true } };

export default function ProfilePage() {
  return <ProfileForm />;
}
