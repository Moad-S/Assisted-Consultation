import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";

const BASE =
  "prose max-w-[72ch] text-ink prose-headings:text-ink prose-strong:text-ink prose-a:text-action prose-code:before:content-none prose-code:after:content-none prose-li:marker:text-ink-muted wrap-anywhere";

const VARIANTS = {
  // Chat messages: read as speech, so keep them tight
  message: "prose-p:my-0 prose-p:leading-relaxed [&_p+p]:mt-3 prose-ul:my-2 prose-ol:my-2",
  // Summaries: section headings need to be findable at a glance
  document:
    "prose-headings:font-bold prose-h1:text-xl prose-h2:mt-8 prose-h2:mb-3 prose-h2:border-t prose-h2:border-line prose-h2:pt-5 prose-h2:text-lg [&>h2:first-child]:mt-0 [&>h2:first-child]:border-0 [&>h2:first-child]:pt-0 prose-h3:text-base prose-li:my-1 prose-p:my-3",
};

export default function Markdown({ text, variant = "message" }) {
  if (!text) return null;
  return (
    <div className={`${BASE} ${VARIANTS[variant]}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
