import PlayerClient from "@/components/player/PlayerClient";

export default async function PlayPage({ params }: { params: Promise<{ songId: string }> }) {
  const { songId } = await params;
  return <PlayerClient songId={songId} />;
}
