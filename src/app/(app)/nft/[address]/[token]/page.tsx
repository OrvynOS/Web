import { ItemView } from "./ItemView";

export const metadata = { title: "NFT" };

type Props = { params: Promise<{ address: string; token: string }> };

export default async function ItemPage({ params }: Props) {
  const { address, token } = await params;
  return <ItemView address={address.toLowerCase()} token={token} />;
}
