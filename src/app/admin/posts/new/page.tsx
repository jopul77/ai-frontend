import { PostEditor } from "@/components/admin/PostEditor";

export default function NuovoPostPage() {
  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">Nuovo post</h2>
      <PostEditor />
    </div>
  );
}

