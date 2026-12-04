import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

interface Props {
  content: string;
}

const markdownComponents: Components = {
  code({ node: _node, className, children, ...props }) {
    void _node;
    return (
      <code
        className={`${className ?? ""} before:!content-none after:!content-none`.trim()}
        {...props}
      >
        {children}
      </code>
    );
  },
};

export default function MarkdownRenderer({ content }: Props) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={markdownComponents}
    >
      {content}
    </ReactMarkdown>
  );
}
