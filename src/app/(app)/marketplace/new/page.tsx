import { NewPost } from "./NewPost";

export const metadata = { title: "New post" };

export default function NewPostPage() {
  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Trade</p>
          <h1>New post</h1>
        </div>
      </section>
      <NewPost />
    </>
  );
}
