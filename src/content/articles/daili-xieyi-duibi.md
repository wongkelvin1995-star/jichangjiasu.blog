---
title: 代理协议对比：Shadowsocks、VLESS、Trojan 与 Hysteria2
description: 代理协议对比：用一张表讲清 Shadowsocks、VMess、VLESS、Trojan 与 Hysteria2 的传输方式、加密方式和客户端支持情况，并说明对机场 VPN 用户来说，协议真正需要关心的是什么。
category: vpn-zhishi
pubDate: 2026-12-11
order: 4
keywords: [代理协议, Shadowsocks, VLESS, Trojan, Hysteria2]
points:
  - 协议由服务商决定，用户能选的是客户端；需要关心的主要是客户端是否支持该协议。
  - Shadowsocks、VLESS、Trojan 走 TCP，Hysteria2 基于 QUIC 走 UDP，在丢包较多的线路上表现不同。
  - 在专线线路上，不同协议之间的速度差异通常远小于线路本身的差异。
faq:
  - q: 哪个协议速度最快？
    a: 没有固定答案。在质量好的线路上，各协议的速度差别很小，瓶颈在带宽。在丢包较多的公网线路上，基于 QUIC 的 Hysteria2 往往能跑出更高的吞吐。对普通用户而言，线路的影响远大于协议。
  - q: 机场用什么协议，我可以自己改吗？
    a: 不可以。协议和加密方式是服务端配置的一部分，订阅里已经写好，客户端只能照此连接。你能做的是选择一个支持该协议的客户端。
  - q: 旧版 Clash 连不上节点是协议的原因吗？
    a: 很可能是。原版 Clash 内核不支持 VLESS、Hysteria2 等较新的协议，使用这些协议的订阅需要 Mihomo（原 Clash Meta）内核的客户端。
topics: [clash-jichang]
---

打开一份机场 VPN 的订阅，每个节点后面都跟着一个协议名：Shadowsocks、VLESS、Trojan……它们决定了客户端和服务器之间如何建立连接、如何加密数据。这篇文章用尽量少的术语说明几种主流协议的区别。

## 代理协议和 VPN 协议不是一回事

WireGuard、OpenVPN 这类 VPN 协议工作在网络层，目标是把两端连成一个虚拟的局域网。代理协议工作在更上层，目标是替你转发某一条连接。前者像修了一条隧道，所有车辆都走这里；后者像一位代办，只替你跑指定的几趟。VPN 的基本原理见[VPN 是什么](/vpn-zhishi/vpn-shi-shenme/)。

机场 VPN 使用的基本都是代理协议。

## 五种常见协议

### Shadowsocks

出现最早、使用最广的轻量代理协议，也是「机场」这个名字的来源。它结构简单、加密开销小，各平台的客户端几乎都支持。现在通用的是带认证的加密方式，另有新版的 Shadowsocks 2022 规范。

### VMess

V2Ray 项目最初设计的协议，自带加密，对客户端与服务器的时间同步有要求。目前仍有使用，但新部署的服务更多转向 VLESS。

### VLESS

可以看作 VMess 的精简版：协议本身不再重复加密，而是把加密交给外层的 TLS 或 REALITY，因此额外开销很小。本站资料库中记录了协议的品牌里，VLESS 是出现最多的一种。

### Trojan

设计思路是让代理流量看起来与普通的 HTTPS 访问一致：服务器像一个正常的网站那样使用 TLS 证书，代理数据就在这条 TLS 连接里传输。

### Hysteria2

基于 QUIC（运行在 UDP 之上），自带一套更激进的拥塞控制方式。在丢包明显的线路上，它比基于 TCP 的协议更容易保持速度；但部分网络环境会限制 UDP，此时表现反而不稳定。

## 一张表看区别

| 协议 | 传输层 | 加密方式 | 主要特点 | 客户端支持 |
|---|---|---|---|---|
| Shadowsocks | TCP / UDP | 协议自带 | 简单、轻量、兼容性最好 | 几乎所有客户端 |
| VMess | TCP 等 | 协议自带 | 配置项多，需要时间同步 | 主流客户端 |
| VLESS | TCP 等 | 依赖 TLS / REALITY | 开销小，是目前常见的选择 | Mihomo、sing-box、Shadowrocket 等 |
| Trojan | TCP | TLS | 外观与 HTTPS 一致 | 主流客户端 |
| Hysteria2 | UDP（QUIC） | TLS 1.3 | 丢包线路上吞吐高 | Mihomo、sing-box、Shadowrocket 等 |

## 作为用户，需要关心什么

### 客户端是否支持

这是唯一会让你「完全用不了」的问题。品牌的官方客户端当然支持自家协议；如果想用第三方客户端，要确认它的内核支持订阅里的协议。各平台的选择见[各平台客户端怎么选](/kehuduan/kehuduan-zenme-xuan/)，Clash 系客户端的说明见[Clash 与 Mihomo 入门](/kehuduan/clash-mihomo-rumen/)。

### 协议不是速度的决定因素

在 IEPL、IPLC 这类专线上，线路本身几乎不丢包，各协议都能跑满带宽，差别可以忽略。协议之间的差异主要体现在质量较差的公网线路上。换句话说，先看[线路](/vpn-zhishi/iepl-iplc-zhuanxian/)，再看协议。

### 不必为了协议选品牌

同一家机场可能同时提供两三种协议的节点，也可能随时更换。品牌资料页的「线路与节点」一节会列出资料库记录的协议；没有记录的品牌，可以在购买前向客服询问，或者用官方客户端直接连接。

## 小结

协议是服务商的工程选择。对用户来说，它主要影响「我的客户端能不能用」，而不是「这家机场好不好」。判断好坏，仍然要回到线路、带宽和实际测试上，读数方法见[延迟、抖动、丢包与带宽](/vpn-zhishi/yanchi-doudong-daikuan/)。
