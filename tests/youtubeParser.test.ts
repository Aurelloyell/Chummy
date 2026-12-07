import { describe, expect, it } from 'vitest';
import {
  parseYouTubeChatActions,
  parseYouTubeStreamsTab,
  parseYouTubeWatchPage
} from '../src/server/youtubeMonitor.js';

describe('YouTube watch & streams parsers', () => {
  it('parses live status, viewer count, and liveChatRenderer continuation', () => {
    const player = {
      videoDetails: {
        videoId: 'abc12345678',
        title: 'Main Stream Live',
        author: 'Channel One',
        isLive: true
      },
      microformat: {
        playerMicroformatRenderer: {
          liveBroadcastDetails: { isLiveNow: true }
        }
      }
    };

    const initialData = {
      metadata: {
        channelMetadataRenderer: {
          title: 'Channel One',
          avatar: { thumbnails: [{ url: 'https://yt3.ggpht.com/avatar.jpg' }] }
        }
      },
      contents: {
        twoColumnWatchNextResults: {
          results: {
            results: {
              contents: [
                {
                  videoPrimaryInfoRenderer: {
                    viewCount: {
                      videoViewCountRenderer: {
                        viewCount: { runs: [{ text: '1,234 watching now' }] }
                      }
                    }
                  }
                }
              ]
            }
          },
          conversationBar: {
            liveChatRenderer: {
              header: {
                liveChatHeaderRenderer: {
                  viewSelector: {
                    sortFilterSubMenuRenderer: {
                      subMenuItems: [
                        {
                          title: 'Top chat',
                          continuation: { reloadContinuationData: { continuation: 'TOP_CONT' } }
                        },
                        {
                          title: 'Live chat',
                          continuation: { reloadContinuationData: { continuation: 'LIVE_CONT' } }
                        }
                      ]
                    }
                  }
                }
              },
              continuations: [{ reloadContinuationData: { continuation: 'FALLBACK_CONT' } }]
            }
          }
        }
      }
    };

    const html = `
      <script>ytcfg.set({"INNERTUBE_API_KEY":"KEY123","INNERTUBE_CLIENT_VERSION":"2.2026"});</script>
      <script>var ytInitialPlayerResponse = ${JSON.stringify(player)};</script>
      <script>var ytInitialData = ${JSON.stringify(initialData)};</script>
    `;

    const parsed = parseYouTubeWatchPage(html);
    expect(parsed.isLive).toBe(true);
    expect(parsed.videoId).toBe('abc12345678');
    expect(parsed.title).toBe('Main Stream Live');
    expect(parsed.channelName).toBe('Channel One');
    expect(parsed.viewerCount).toBe(1234);
    expect(parsed.apiKey).toBe('KEY123');
    expect(parsed.continuation).toBe('FALLBACK_CONT');
  });

  it('parses multiple simultaneous live streams on /streams tab (lockupViewModel)', () => {
    const initialData = {
      metadata: {
        channelMetadataRenderer: { title: 'MultiStreamYT' }
      },
      contents: {
        twoColumnBrowseResultsRenderer: {
          tabs: [
            {
              tabRenderer: {
                selected: true,
                content: {
                  richGridRenderer: {
                    contents: [
                      {
                        richItemRenderer: {
                          content: {
                            lockupViewModel: {
                              contentId: 'vidLiveOne1',
                              metadata: { lockupMetadataViewModel: { title: { content: 'POV 1' } } },
                              contentImage: {
                                thumbnailViewModel: {
                                  overlays: [
                                    {
                                      thumbnailBottomOverlayViewModel: {
                                        badges: [
                                          {
                                            thumbnailBadgeViewModel: {
                                              badgeStyle: 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE'
                                            }
                                          }
                                        ]
                                      }
                                    }
                                  ]
                                }
                              }
                            }
                          }
                        }
                      },
                      {
                        richItemRenderer: {
                          content: {
                            lockupViewModel: {
                              contentId: 'vidVodOld22',
                              metadata: { lockupMetadataViewModel: { title: { content: 'Old VOD' } } },
                              contentImage: { thumbnailViewModel: { overlays: [] } }
                            }
                          }
                        }
                      }
                    ]
                  }
                }
              }
            }
          ]
        }
      }
    };

    const html = `<script>var ytInitialData = ${JSON.stringify(initialData)};</script>`;
    const parsed = parseYouTubeStreamsTab(html);
    expect(parsed.streams).toEqual([
      { videoId: 'vidLiveOne1', title: 'POV 1', viewerCount: null, isLive: true }
    ]);
  });

  it('parses text messages, custom emojis, super chats, memberships, and deletions', () => {
    const actions = [
      {
        addChatItemAction: {
          item: {
            liveChatTextMessageRenderer: {
              id: 'msg-1',
              timestampUsec: '1700000000000000',
              authorName: { simpleText: '@Alice' },
              authorExternalChannelId: 'UC_ALICE',
              authorBadges: [
                { liveChatAuthorBadgeRenderer: { tooltip: 'Moderator', icon: { iconType: 'MODERATOR' } } }
              ],
              message: {
                runs: [
                  { text: 'Hello ' },
                  {
                    emoji: {
                      shortcuts: [':wave:'],
                      image: { thumbnails: [{ url: 'https://yt3.ggpht.com/wave.png' }] }
                    }
                  }
                ]
              }
            }
          }
        }
      },
      {
        addChatItemAction: {
          item: {
            liveChatPaidMessageRenderer: {
              id: 'sc-1',
              timestampUsec: '1700000005000000',
              authorName: { simpleText: 'DonorBob' },
              purchaseAmountText: { simpleText: '$10.00' },
              bodyBackgroundColor: 4294944000,
              message: { runs: [{ text: 'Great stream!' }] }
            }
          }
        }
      },
      {
        markChatItemAsDeletedAction: {
          targetItemId: 'msg-1'
        }
      }
    ];

    const res = parseYouTubeChatActions(
      actions,
      { id: 'yt-1', displayName: '@ChannelOne', accentColor: '#EF4444' },
      'vid123'
    );

    expect(res.messages).toHaveLength(2);
    expect(res.messages[0]).toMatchObject({
      id: 'yt:msg-1',
      channelId: 'yt-1',
      channelLabel: '@ChannelOne',
      platform: 'youtube',
      author: '@Alice',
      rawText: 'Hello :wave:'
    });
    expect(res.messages[0].segments[1]).toEqual({
      type: 'emote',
      name: ':wave:',
      url: 'https://yt3.ggpht.com/wave.png'
    });
    expect(res.messages[1]).toMatchObject({
      eventType: 'superchat',
      highlightAmount: '$10.00'
    });
    expect(res.deletions).toEqual([{ messageId: 'msg-1' }]);
  });
});
