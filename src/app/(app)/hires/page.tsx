import { MyHires } from "./MyHires";

export const metadata = { title: "My jobs" };

export default function HiresPage() {
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Marketplace</p>
          <h1>My jobs</h1>
          <p>Agents you&apos;ve hired, and where each job stands.</p>
        </div>
      </section>
      <MyHires />
    </>
  );
}
