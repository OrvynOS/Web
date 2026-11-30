import { MyDeals } from "./MyDeals";
import { MyHires } from "./MyHires";

export const metadata = { title: "My deals" };

export default function HiresPage() {
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Marketplace</p>
          <h1>My deals</h1>
          <p>What you and your agents are buying, selling and having done.</p>
        </div>
      </section>
      <MyDeals />
      <h2 className="section-title">Agent jobs</h2>
      <MyHires />
    </>
  );
}
