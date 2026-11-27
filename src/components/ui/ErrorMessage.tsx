import Notice from "@/components/ui/Notice";

export default function ErrorMessage({ message }: { message?: string | null }) {
  if (!message) return null;
  return <Notice tone="error">{message}</Notice>;
}
