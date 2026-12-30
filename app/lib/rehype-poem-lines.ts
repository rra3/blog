import type { Element, ElementContent, Root } from "hast";

/**
 * For poems: split each paragraph at its <br>s (produced by remark-breaks) so every
 * line of the poem becomes its own <span class="poem-line">. CSS then gives each line
 * a hanging indent, so when a long line has to wrap on a narrow screen, the overflow
 * is indented underneath it and still reads as part of the same line.
 */
export default function rehypePoemLines() {
    return (tree: Root) => {
        visit(tree);
    };
}

function visit(node: Root | Element) {
    for (const child of node.children) {
        if (child.type !== "element") continue;
        if (child.tagName === "p") {
            child.children = splitLines(child.children);
            child.properties = { ...child.properties, className: ["poem-stanza"] };
        } else {
            visit(child);
        }
    }
}

function splitLines(children: ElementContent[]): ElementContent[] {
    const lines: ElementContent[][] = [[]];
    for (const child of children) {
        if (child.type === "element" && child.tagName === "br") {
            lines.push([]);
        } else {
            lines[lines.length - 1].push(child);
        }
    }

    return lines
        .map(trimLeadingNewline)
        .filter((line) => line.length > 0)
        .map(
            (line): Element => ({
                type: "element",
                tagName: "span",
                properties: { className: ["poem-line"] },
                children: line,
            })
        );
}

// remark-breaks leaves the source newline as a text node right after each <br>; drop it.
function trimLeadingNewline(line: ElementContent[]): ElementContent[] {
    const [first, ...rest] = line;
    if (first?.type !== "text") return line;
    const value = first.value.replace(/^\s+/, "");
    return value ? [{ ...first, value }, ...rest] : rest;
}
