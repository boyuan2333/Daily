import { createServer } from "node:http";

const port = Number(process.env.DAILY_MOCK_AI_PORT || "0");
const host = "127.0.0.1";

const microSplit = {
  action: "MICRO_SPLIT",
  microSplit: {
    candidates: [
      {
        actionText: "先打开笔记窗口",
        completionStandard: "窗口已在前台",
        doNotDo: "不要刷消息",
        isFiveMinuteStarter: true,
      },
      {
        actionText: "写下标题一行",
        completionStandard: "标题已落笔",
        doNotDo: "不要扩成大纲",
        isFiveMinuteStarter: false,
      },
    ],
  },
};

const server = createServer((req, res) => {
  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => {
    if (req.method === "POST" && req.url?.includes("/chat/completions")) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(microSplit) } }] }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
});

server.listen(port, host, () => {
  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  process.stdout.write(`MOCK_AI_URL=http://${host}:${actualPort}/v1\n`);
});
