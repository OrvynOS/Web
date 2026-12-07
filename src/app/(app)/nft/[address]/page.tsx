import { CollectionView } from "./CollectionView";

export const metadata = { title: "NFT collection" };

type Props = { params: Promise<{ address: string }> };

export default async function CollectionPage({ params }: Props) {
  return <CollectionView address={(await params).address.toLowerCase()} />;
}
