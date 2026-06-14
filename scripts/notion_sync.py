#!/usr/bin/env python3
"""
Luxembourgish Study Plan Notion Syncer
Generates a 32-day learning schedule from data.json, examTopics.json, and index.html,
and syncs it to a Notion database.
"""

import os
import sys
import json
import time
import argparse
import requests
from datetime import datetime, timedelta

# 12 productivity/learning systems videos extracted from youtube-learning/index.html
VIDEOS = [
    {"id": "qPjmlEy_9-g", "title": "How to Get Ahead of 99% of People (with AI)"},
    {"id": "oKghjR_9fsg", "title": "You're Not Behind (yet): How to Learn AI in 12 Minutes"},
    {"id": "m7U0353WlrQ", "title": "If You're Ambitious But Unfocused, AI Makes You Dangerous"},
    {"id": "VeU6gScy92s", "title": "How To Become Dangerously Self-Educated (with AI)"},
    {"id": "EVDQ1MijHbk", "title": "Dan Koe: How To Get Ahead Of 99% Of People in 2026"},
    {"id": "p3F-1QyvHnY", "title": "Success Is Hard Until You Build Systems Like This (p3F-1QyvHnY)"},
    {"id": "MBPHU7aaklM", "title": "Success Is Hard Until You Build Systems Like This (MBPHU7aaklM)"},
    {"id": "BDde5vwj83E", "title": "The Notebook System That Saved My Brain"},
    {"id": "gnIL4xiWZa4", "title": "Why Powerful People Suddenly Disappear! | Robert Greene"},
    {"id": "A05CUSOwbII", "title": "The Psychology of Making People Respect You Instantly! | Robert Greene"},
    {"id": "Q0pAWZiV2GU", "title": "The Only 7 Books You Need to Educate Yourself Like the Top 1%"},
    {"id": "_QXjl-4IuzY", "title": "Never let your BRAIN get DISTRACTED again"}
]

def load_env():
    """Manually parse .env to populate os.environ, preserving local keys."""
    env_file = ".env"
    if os.path.exists(env_file):
        with open(env_file, "r") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#"):
                    parts = line.split("=", 1)
                    if len(parts) == 2:
                        key = parts[0].strip()
                        val = parts[1].strip()
                        if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
                            val = val[1:-1]
                        if val:
                            os.environ[key] = val

def load_data():
    """Load vocabulary and exam topics from local JSON files."""
    vocab_path = "src/data/data.json"
    topics_path = "src/data/examTopics.json"

    if not os.path.exists(vocab_path):
        print(f"Error: {vocab_path} not found. Are you running from the project root?")
        sys.exit(1)
    if not os.path.exists(topics_path):
        print(f"Error: {topics_path} not found.")
        sys.exit(1)

    with open(vocab_path, "r") as f:
        vocab_data = json.load(f)

    with open(topics_path, "r") as f:
        topics_data = json.load(f)

    return vocab_data, topics_data

def generate_schedule(vocab_data, topics_data):
    """Generate 32-day schedule with learning and revision phases."""
    vocabulary = sorted(vocab_data["vocabulary"], key=lambda x: x["id"])
    chapters = {c["id"]: c["name"] for c in vocab_data["chapters"]}
    
    # 15 topics in examTopics
    topics_dict = topics_data["topics"]
    topic_keys = list(topics_dict.keys())

    # Skip Chapters 1 and 2 vocabulary (already prepared)
    learning_vocab = [w for w in vocabulary if w["chapter"] not in (1, 2)]
    
    schedule = []
    start_dt = datetime(2026, 6, 14)
    exam_dt = datetime(2026, 9, 15)

    # --- Phase 1: Learning Phase (Days 1 to 23) ---
    # 340 cards left / 15 per day = 22.66 days -> 23 days total.
    for day in range(1, 24):
        current_dt = start_dt + timedelta(days=day - 1)
        days_left = (exam_dt - current_dt).days
        date_str = current_dt.strftime("%Y-%m-%d")
        title_str = current_dt.strftime("%A, %b %d") + f" (Day {day:02d})"

        start_idx = (day - 1) * 15
        end_idx = min(start_idx + 15, len(learning_vocab))
        day_words = learning_vocab[start_idx:end_idx]

        # Dominant chapter name
        if day_words:
            ch_id = day_words[0]["chapter"]
            chapter_name = f"Chapter {ch_id}: {chapters.get(ch_id, 'Unknown')}".replace(",", " &")
        else:
            chapter_name = "Review"

        # Previous day's words for session-start active recall review
        prev_words = []
        if day > 1:
            prev_start_idx = (day - 2) * 15
            prev_end_idx = min(prev_start_idx + 15, len(learning_vocab))
            prev_words = learning_vocab[prev_start_idx:prev_end_idx]

        # Topic assignment: cycle through the 15 topics
        topic_idx = min(len(topic_keys) - 1, (day - 1) // 2)
        topic_id = topic_keys[topic_idx]
        topic_info = topics_dict[topic_id]
        topic_name = f"Topic {topic_idx + 1}: {topic_info.get('title_lb', topic_id)}"
        topic_title_en = topic_info.get("title_en", "")
        topic_questions = topic_info.get("questions", [])
        model_answer = topic_info.get("model_answer", {})

        # Video assignment: 1 video every 2-3 days
        video_days = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 30, 32]
        video = None
        if day in video_days:
            video_idx = video_days.index(day)
            if video_idx < len(VIDEOS):
                video = VIDEOS[video_idx]

        schedule.append({
            "day": day,
            "phase": "Learning Phase (Chapters 3-8)",
            "date": date_str,
            "title": title_str,
            "days_left": days_left,
            "chapter_name": chapter_name,
            "topic_id": topic_id,
            "topic_name": topic_name,
            "topic_title_en": topic_title_en,
            "topic_questions": topic_questions,
            "model_answer": model_answer,
            "words": day_words,
            "prev_words": prev_words,
            "video": video
        })

    # --- Phase 2: Active Recall & Revision Phase (Days 24 to 32) ---
    # Reviewing all 8 chapters, 1 chapter per day. Day 32 is a final review.
    revision_days = [
        {"ch": 1, "topics": ["sproochen", "meng_famill"]},         # Day 24: Revise Chapter 1, topics: Languages, Family
        {"ch": 2, "topics": ["wunnen", "sozial_kontakter"]},      # Day 25: Revise Chapter 2, topics: Housing, Social
        {"ch": 3, "topics": ["stot_akafen", "kaddoen"]},           # Day 26: Revise Chapter 3, topics: Housework, Gifts
        {"ch": 4, "topics": ["medien", "gesondheet"]},            # Day 27: Revise Chapter 4
        {"ch": 5, "topics": ["meng_aarbecht", "summer_wanter"]},  # Day 28: Revise Chapter 5
        {"ch": 6, "topics": ["transportmettelen"]},               # Day 29: Revise Chapter 6
        {"ch": 7, "topics": ["hobbyen", "sport"]},                 # Day 30: Revise Chapter 7
        {"ch": 8, "topics": ["reesen", "moud_kleeder"]},          # Day 31: Revise Chapter 8
        {"ch": None, "topics": []}                                 # Day 32: Final review
    ]

    for idx, rev in enumerate(revision_days):
        day = 24 + idx
        current_dt = start_dt + timedelta(days=day - 1)
        days_left = (exam_dt - current_dt).days
        date_str = current_dt.strftime("%Y-%m-%d")
        title_str = current_dt.strftime("%A, %b %d") + f" (Day {day:02d}) [REVISION]"

        ch_id = rev["ch"]
        if ch_id is not None:
            chapter_vocab = [w for w in vocabulary if w["chapter"] == ch_id]
            chapter_name = f"REVISE Chapter {ch_id}: {chapters.get(ch_id, 'Unknown')}".replace(",", " &")
        else:
            chapter_vocab = []
            chapter_name = "Final Comprehensive Review"

        # Topic assignment
        if rev["topics"]:
            primary_topic_id = rev["topics"][0]
            topic_info = topics_dict[primary_topic_id]
            topic_name = f"Review Topic: {topic_info.get('title_lb', primary_topic_id)}"
            topic_title_en = topic_info.get("title_en", "")
            topic_questions = topic_info.get("questions", [])
            model_answer = topic_info.get("model_answer", {})
        else:
            primary_topic_id = None
            topic_name = "Review All Topics"
            topic_title_en = "Review any speaking tutor personas/topics"
            topic_questions = []
            model_answer = {}

        # Previous day's words review:
        # Day 24 starts by checking Day 23's words.
        # Day 25 starts by checking Day 24's revised chapter (Chapter 1).
        prev_words = []
        if day == 24:
            prev_words = learning_vocab[-10:]  # Day 23's last 10 words
        else:
            prev_ch_id = revision_days[idx - 1]["ch"]
            if prev_ch_id is not None:
                prev_words = [w for w in vocabulary if w["chapter"] == prev_ch_id]

        video_days = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 30, 32]
        video = None
        if day in video_days:
            video_idx = video_days.index(day)
            if video_idx < len(VIDEOS):
                video = VIDEOS[video_idx]

        schedule.append({
            "day": day,
            "phase": "Revision Phase (Chapters 1-8)",
            "date": date_str,
            "title": title_str,
            "days_left": days_left,
            "chapter_name": chapter_name,
            "topic_id": primary_topic_id,
            "topic_name": topic_name,
            "topic_title_en": topic_title_en,
            "topic_questions": topic_questions,
            "model_answer": model_answer,
            "words": chapter_vocab,
            "prev_words": prev_words,
            "video": video
        })

    return schedule

def print_dry_run(schedule):
    """Print the generated schedule in a readable console format."""
    print("=" * 80)
    print("                 LUXEMBOURGISH 32-DAY STUDY PLAN - DRY RUN")
    print("=" * 80)
    for d in schedule:
        print(f"\n--- {d['title']} (Date: {d['date']}) ---")
        print(f"Phase       : {d['phase']}")
        print(f"Countdown   : {d['days_left']} days left until exam")
        print(f"Focus       : {d['chapter_name']}")
        print(f"Words Count : {len(d['words'])} words")
        words_preview = ", ".join([w["luxembourgish"] for w in d["words"][:5]])
        if len(d["words"]) > 5:
            words_preview += f" ... (+{len(d['words']) - 5} more)"
        print(f"Words (5)   : {words_preview}")
        print(f"Yesterday's : {len(d['prev_words'])} words to review at start of session")
        print(f"Exam Topic  : {d['topic_name']} ({d['topic_title_en']})")
        if d['video']:
            print(f"Video       : {d['video']['title']} (https://youtube.com/watch?v={d['video']['id']})")
        else:
            print("Video       : App Listening Practice / general Luxembourgish media")
        print(f"Blocked Time: 10:00 - 11:00 AM & 10:00 - 11:00 PM (2 hours total)")
    print("=" * 80)

def create_notion_database(notion_key, parent_page_id):
    """Create a new database inside the parent page."""
    url = "https://api.notion.com/v1/databases"
    headers = {
        "Authorization": f"Bearer {notion_key}",
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28"
    }
    payload = {
        "parent": {
            "type": "page_id",
            "page_id": parent_page_id
        },
        "title": [
            {
                "type": "text",
                "text": {
                    "content": "🇱🇺 Luxembourgish 32-Day Study Plan"
                }
            }
        ],
        "properties": {
            "Day": {
                "title": {}
            },
            "Date": {
                "date": {}
            },
            "Exam Countdown": {
                "rich_text": {}
            },
            "Chapter": {
                "select": {}
            },
            "Topic": {
                "select": {}
            },
            "Status": {
                "status": {}
            },
            "Video": {
                "rich_text": {}
            },
            "Words to Learn": {
                "rich_text": {}
            },
            "Study Time": {
                "rich_text": {}
            }
        }
    }
    
    response = requests.post(url, json=payload, headers=headers)
    if response.status_code != 200:
        print(f"Error creating database: {response.status_code}")
        print(response.text)
        sys.exit(1)
        
    db_data = response.json()
    db_id = db_data["id"]
    print(f"Successfully created Notion Database! ID: {db_id}")
    return db_id

def add_day_to_notion(notion_key, db_id, day_data):
    """Create a page in the Notion database for a specific day."""
    url = "https://api.notion.com/v1/pages"
    headers = {
        "Authorization": f"Bearer {notion_key}",
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28"
    }

    words_list = [w["luxembourgish"] for w in day_data["words"]]
    words_str = ", ".join(words_list)
    if len(words_str) > 200:
        words_str = words_str[:197] + "..."

    # Handles revision focus string
    if "REVISION" in day_data["title"]:
        words_str = f"REVISE {day_data['chapter_name']} ({len(day_data['words'])} words)"

    video_str = "App Listening Practice"
    if day_data["video"]:
        video_str = day_data["video"]["title"]

    # Build properties
    properties = {
        "Day": {
            "title": [
                {
                    "text": {
                        "content": day_data["title"]
                    }
                }
            ]
        },
        "Date": {
            "date": {
                "start": day_data["date"]
            }
        },
        "Exam Countdown": {
            "rich_text": [
                {
                    "text": {
                        "content": f"{day_data['days_left']} days left"
                    }
                }
            ]
        },
        "Chapter": {
            "select": {
                "name": day_data["chapter_name"]
            }
        },
        "Topic": {
            "select": {
                "name": day_data["topic_name"]
            }
        },
        "Status": {
            "status": {
                "name": "Not started"
            }
        },
        "Video": {
            "rich_text": [
                {
                    "text": {
                        "content": video_str
                    }
                }
            ]
        },
        "Words to Learn": {
            "rich_text": [
                {
                    "text": {
                        "content": words_str
                    }
                }
            ]
        },
        "Study Time": {
            "rich_text": [
                {
                    "text": {
                        "content": "10:00-11:00 AM & 10:00-11:00 PM"
                    }
                }
            ]
        }
    }

    # Build children blocks (Page content)
    children = []

    # 1. Block Time Callout
    children.append({
        "object": "block",
        "type": "callout",
        "callout": {
            "rich_text": [
                {
                    "text": {
                        "content": f"⏰ Study Sessions Blocked: 10:00 AM - 11:00 AM & 10:00 PM - 11:00 PM (2 Hours Total)\n🎯 Sproochentest Exam (Sept 15) Countdown: {day_data['days_left']} days left!"
                    },
                    "annotations": {
                        "bold": True
                    }
                }
            ],
            "icon": {
                "emoji": "🕒"
            },
            "color": "blue_background"
        }
    })

    # 2. Yesterday's Review Section (Active Recall)
    if day_data["prev_words"]:
        children.append({
            "object": "block",
            "type": "heading_2",
            "heading_2": {
                "rich_text": [{"text": {"content": "🔄 1. Start of Session: Yesterday's Active Recall (15-20 min)"}}]
            }
        })
        children.append({
            "object": "block",
            "type": "to_do",
            "to_do": {
                "rich_text": [{"text": {"content": "Active Recall Check: Try to recall the Luxembourgish translation for the words listed below before looking."}}],
                "checked": False
            }
        })
        # Limit prev words bullet blocks to 15 to avoid exceeding page body limits
        for w in day_data["prev_words"][:15]:
            children.append({
                "object": "block",
                "type": "bulleted_list_item",
                "bulleted_list_item": {
                    "rich_text": [
                        {"text": {"content": w["english"]}, "annotations": {"bold": True}},
                        {"text": {"content": f" (Lux: {w['luxembourgish']})"}}
                    ]
                }
            })
        if len(day_data["prev_words"]) > 15:
            children.append({
                "object": "block",
                "type": "paragraph",
                "paragraph": {
                    "rich_text": [{"text": {"content": f"... and {len(day_data['prev_words']) - 15} more words."}}]
                }
            })

    # 3. Main Vocab Section
    is_revision_day = "REVISION" in day_data["title"]
    vocab_section_title = "📚 2. New Vocabulary to Learn (15 Words)" if not is_revision_day else f"📚 2. Comprehensive Chapter Revision ({len(day_data['words'])} Words)"
    
    children.append({
        "object": "block",
        "type": "heading_2",
        "heading_2": {
            "rich_text": [{"text": {"content": vocab_section_title}}]
        }
    })

    # Output words as bullets, max 35 blocks to keep payload safe
    limit_bullets = 35
    for w in day_data["words"][:limit_bullets]:
        children.append({
            "object": "block",
            "type": "bulleted_list_item",
            "bulleted_list_item": {
                "rich_text": [
                    {"text": {"content": w["luxembourgish"]}, "annotations": {"bold": True}},
                    {"text": {"content": f" — {w['english']}"}}
                ]
            }
        })

    if len(day_data["words"]) > limit_bullets:
        children.append({
            "object": "block",
            "type": "paragraph",
            "paragraph": {
                "rich_text": [{"text": {"content": f"... and {len(day_data['words']) - limit_bullets} more words (Refer to the 'Words to Learn' property above for the full list)."}}]
            }
        })

    if not day_data["words"]:
        children.append({
            "object": "block",
            "type": "paragraph",
            "paragraph": {
                "rich_text": [{"text": {"content": "No new words today. Practice review words and conversation!"}}]
            }
        })

    # 4. Daily Routine Checklist
    children.append({
        "object": "block",
        "type": "heading_2",
        "heading_2": {
            "rich_text": [{"text": {"content": "📝 3. Daily Study Routine Checklist"}}]
        }
    })

    if not is_revision_day:
        children.append({
            "object": "block",
            "type": "to_do",
            "to_do": {
                "rich_text": [{"text": {"content": "Study new words: Read the 15 words 10 times out loud, involving all senses."}}],
                "checked": False
            }
        })
        children.append({
            "object": "block",
            "type": "to_do",
            "to_do": {
                "rich_text": [{"text": {"content": "Study new words: Close eyes and repeat the 15 words 10 times out loud."}}],
                "checked": False
            }
        })
    else:
        children.append({
            "object": "block",
            "type": "to_do",
            "to_do": {
                "rich_text": [{"text": {"content": f"Active Recall: Go through the {len(day_data['words'])} words from this chapter."}}],
                "checked": False
            }
        })
        children.append({
            "object": "block",
            "type": "to_do",
            "to_do": {
                "rich_text": [{"text": {"content": "Reinforce: For any forgotten words, read 10x out loud & repeat 10x eyes closed."}}],
                "checked": False
            }
        })

    topic_practice_msg = f"Practice conversation with AI Speaking Tutor on Topic: {day_data['topic_name']}."
    children.append({
        "object": "block",
        "type": "to_do",
        "to_do": {
            "rich_text": [{"text": {"content": topic_practice_msg}}],
            "checked": False
        }
    })

    if day_data["video"]:
        video_msg = f"Watch video: {day_data['video']['title']} (https://youtube.com/watch?v={day_data['video']['id']})"
    else:
        video_msg = "Do B1 listening comprehension exercise on the app / general Luxembourgish media."
        
    children.append({
        "object": "block",
        "type": "to_do",
        "to_do": {
            "rich_text": [{"text": {"content": video_msg}}],
            "checked": False
        }
    })

    # 5. Conversation Practice Section
    children.append({
        "object": "block",
        "type": "heading_2",
        "heading_2": {
            "rich_text": [{"text": {"content": f"🗣️ 4. Conversation Practice: {day_data['topic_name']}"}}]
        }
    })

    if day_data["topic_questions"]:
        children.append({
            "object": "block",
            "type": "paragraph",
            "paragraph": {
                "rich_text": [{"text": {"content": "Practice answering these official exam questions out loud:"}, "annotations": {"italic": True}}]
            }
        })
        for q in day_data["topic_questions"][:5]:
            q_text = f"• {q['lb']} ({q['en']})"
            children.append({
                "object": "block",
                "type": "paragraph",
                "paragraph": {
                    "rich_text": [{"text": {"content": q_text}}]
                }
            })
    else:
        children.append({
            "object": "block",
            "type": "paragraph",
            "paragraph": {
                "rich_text": [{"text": {"content": "General conversation practice. Choose any topic on the AI Speaking Tutor."}}]
            }
        })

    # 6. Model Answer Scaffold
    if day_data["model_answer"] and "example_lb" in day_data["model_answer"]:
        children.append({
            "object": "block",
            "type": "heading_3",
            "heading_3": {
                "rich_text": [{"text": {"content": "Model Answer Scaffold"}}]
            }
        })
        children.append({
            "object": "block",
            "type": "paragraph",
            "paragraph": {
                "rich_text": [
                    {"text": {"content": "Luxembourgish: "}, "annotations": {"bold": True}},
                    {"text": {"content": day_data["model_answer"]["example_lb"]}}
                ]
            }
        })
        children.append({
            "object": "block",
            "type": "paragraph",
            "paragraph": {
                "rich_text": [
                    {"text": {"content": "English: "}, "annotations": {"bold": True, "italic": True}},
                    {"text": {"content": day_data["model_answer"]["example_en"]}}
                ]
            }
        })

    payload = {
        "parent": {
            "database_id": db_id
        },
        "properties": properties,
        "children": children
    }

    # Notion API call
    response = requests.post(url, json=payload, headers=headers)
    if response.status_code != 200:
        print(f"Error adding Day {day_data['day']}: {response.status_code}")
        print(response.text)
        return False
    return True

def sync_to_notion(schedule, notion_key, parent_page_id):
    """Create database and insert all 32 days into Notion, handling rate limits."""
    print("Starting Notion Synchronization...")
    db_id = create_notion_database(notion_key, parent_page_id)
    
    print("Adding 32 days of study plan to database. This will take a moment (respecting Notion rate limits)...")
    for d in schedule:
        print(f"Syncing Day {d['day']}/32... ", end="", flush=True)
        success = add_day_to_notion(notion_key, db_id, d)
        if success:
            print("Done")
        else:
            print("FAILED")
        
        # Notion rate limit recommendation: 3 requests per second
        time.sleep(0.4)
        
    print("\nSynchronization complete! View your study plan in Notion.")

def main():
    parser = argparse.ArgumentParser(description="Generate Luxembourgish study plan and sync with Notion.")
    parser.add_argument("--dry-run", action="store_true", help="Print schedule to console without syncing to Notion.")
    args = parser.parse_args()

    # Load environment variables
    load_env()
    
    # Load files
    vocab_data, topics_data = load_data()
    
    # Generate schedule
    schedule = generate_schedule(vocab_data, topics_data)

    if args.dry_run:
        print_dry_run(schedule)
        return

    # Check Notion credentials
    notion_key = os.environ.get("NOTION_API_KEY")
    parent_page_id = os.environ.get("NOTION_PAGE_ID")

    if not notion_key or not parent_page_id:
        print("Error: NOTION_API_KEY or NOTION_PAGE_ID not found in your environment or .env file.")
        print("\nPlease configure them in your .env file:")
        print("NOTION_API_KEY=your_integration_token")
        print("NOTION_PAGE_ID=your_parent_page_uuid")
        print("\nAlternatively, you can run a dry-run to preview the schedule:")
        print("python3 scripts/notion_sync.py --dry-run")
        sys.exit(1)

    sync_to_notion(schedule, notion_key, parent_page_id)

if __name__ == "__main__":
    main()
