"use client";

import MasterProfileForm from "@/components/MasterProfileForm";
import { AuthGuard } from "@/context/AuthContext";

export default function ProfilePage() {
  return (
    <AuthGuard>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <MasterProfileForm />
      </div>
    </AuthGuard>
  );
}
