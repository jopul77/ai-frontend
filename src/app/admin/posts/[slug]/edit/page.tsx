import { PostEditor } from "@/components/admin/PostEditor";

export default async function EditPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">Modifica post</h2>
      <PostEditor slug={slug} />
    </div>
  );
}

