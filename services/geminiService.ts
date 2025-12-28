// Helper to check for API Key selection (specific to Veo requirements)
export const checkApiKey = async (): Promise<boolean> => {
  const apiKey = process.env.PLACEHOLDER_API_KEY || localStorage.getItem('PLACEHOLDER_API_KEY');
  return !!apiKey;
};

export const promptForApiKey = async (): Promise<void> => {
  const apiKey = prompt("请输入您的API密钥:");
  if (apiKey) {
    localStorage.setItem('PLACEHOLDER_API_KEY', apiKey);
  } else {
    alert("API密钥是必需的，请输入API密钥以继续。");
  }
};

// Helper to convert File to Base64
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data:image/xxx;base64, prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
  });
};

export const generateVideo = async (
  prompt: string,
  imageFile: File | null, // imageFile 参数将被忽略，因为新的API不使用它
  config: GenerationConfig
): Promise<string> => {
  // 1. Ensure API Key is available
  const hasKey = await checkApiKey();
  if (!hasKey) {
    await promptForApiKey();
    const hasKeyAfterPrompt = await checkApiKey();
    if (!hasKeyAfterPrompt) {
      throw new Error("API密钥未设置，无法生成视频。");
    }
  }

  // 2. Get API Key and API Base URL
  const apiKey = process.env.PLACEHOLDER_API_KEY || localStorage.getItem('PLACEHOLDER_API_KEY');
  const baseUrl = process.env.PLACEHOLDER_API_URL || localStorage.getItem('PLACEHOLDER_API_URL'); // Use default if not provided

  // 3. Prepare request to the specific API endpoint
  const response = await fetch(`${baseUrl}/v2/videos/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      prompt: prompt,
      model: config.model,
      aspect_ratio: config.aspectRatio,
      duration: config.duration.replace('s', ''), // Remove 's' from duration (e.g., "10s" becomes "10")
      hd: false, // This could be made configurable if needed
      watermark: false,
      private: false
    })
  });

  if (!response.ok) {
    console.log(`视频生成提交失败: ${response.status} ${response.statusText} ${prompt} ${baseUrl} ${apiKey}`);
    throw new Error(`视频生成提交失败: ${response.status} ${response.statusText} ${config.model} ${config.duration.replace('s', '')}`);
  }

  const data = await response.json();
  const taskId = data.task_id;

  if (!taskId) {
      throw new Error("API未返回有效的任务ID。");
  }

  // 4. Poll for completion
  // The API might have a different polling mechanism, so we'll adjust accordingly
  let videoUrl;
  const maxAttempts = 100; // Prevent infinite loops
  let attempts = 0;

  while (attempts < maxAttempts) {
    await new Promise((resolve) => setTimeout(resolve, 5000)); // Poll every 5s

    // Check task status - assuming there's an endpoint to check task status
    const statusResponse = await fetch(`${baseUrl}/v2/videos/generations/${taskId}`, {
      headers: {
        "Authorization": `Bearer ${apiKey}`
      }
    });

    if (!statusResponse.ok) {
      throw new Error(`获取视频生成状态失败: ${statusResponse.status}`);
    }

    const statusData = await statusResponse.json();
    console.log("视频生成状态:", statusData.status);
    if (statusData.status === 'SUCCESS' && statusData.data.output) {
      videoUrl = statusData.data.output;
      break;
    } else if (statusData.status === 'FAILED') {
      throw new Error(`视频生成失败: ${statusData.error || '未知错误'}`);
    }

    attempts++;
  }

  if (attempts >= maxAttempts) {
    throw new Error("视频生成超时，请稍后重试。");
  }

  // Return the video URL
  return videoUrl;
};

// Generate an image using the specific API endpoint
export const generateImage = async (
  prompt: string,
  config: GenerationConfig
): Promise<string> => {
  // 1. Ensure API Key is available
  const hasKey = await checkApiKey();
  if (!hasKey) {
    await promptForApiKey();
    const hasKeyAfterPrompt = await checkApiKey();
    if (!hasKeyAfterPrompt) {
      throw new Error("API密钥未设置，无法生成图片。");
    }
  }

  // 2. Get API Key and API Base URL
  const apiKey = process.env.PLACEHOLDER_API_KEY || localStorage.getItem('PLACEHOLDER_API_KEY');
  const baseUrl = process.env.PLACEHOLDER_API_URL || localStorage.getItem('PLACEHOLDER_API_URL'); // Use default if not provided

  // 3. Prepare request to the specific API endpoint
  const response = await fetch(`${baseUrl}/v2/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      prompt: prompt,
      model: config.model,
      size: config.resolution === '1080p' ? '1920x1080' : '1280x720',
      aspect_ratio: config.aspectRatio
    })
  });

  if (!response.ok) {
    throw new Error(`图片生成提交失败: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const imageUrl = data.data && data.data[0] ? data.data[0].url : null;

  if (!imageUrl) {
    throw new Error("API未返回有效的图片URL。");
  }

  // Return the image URL
  return imageUrl;
};

// Optimize user prompt using the specific API endpoint
export const optimizeUserPrompt = async (
  prompt: string
): Promise<string> => {
  // 1. Ensure API Key is available
  const hasKey = await checkApiKey();
  if (!hasKey) {
    await promptForApiKey();
    const hasKeyAfterPrompt = await checkApiKey();
    if (!hasKeyAfterPrompt) {
      throw new Error("API密钥未设置，无法优化提示词。");
    }
  }

  // 2. Get API Key and API Base URL
  const apiKey = process.env.PLACEHOLDER_API_KEY || localStorage.getItem('PLACEHOLDER_API_KEY');
  const baseUrl = process.env.PLACEHOLDER_API_URL || localStorage.getItem('PLACEHOLDER_API_URL'); // Use default if not provided

  // Prepare the request to the specific API endpoint
  const response = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Authorization": `Bearer ${apiKey}` // Use the configured API key
    },
    body: JSON.stringify({
      model: "gemini-3-pro-preview",
      messages: [
        {
          role: "system",
          content: "你是一位专精于生成式AI（如Veo和Imagen）的世界级提示词工程师。你的任务是将用户的输入重写为极具画面感、细节丰富、艺术性强的提示词，以最大化生成质量。\\n规则：\\n1. 输出必须是 **简体中文**。\\n2. 增强光影、纹理、情绪和镜头角度的描述。\\n3. 保持在150字以内。\\n4. 仅返回优化后的提示词文本，不要包含引号或这是提示词等前缀。"
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 512
    })
  });

  const data = await response.json();

  if (data.choices && data.choices.length > 0) {
    return data.choices[0].message.content;
  } else {
    throw new Error("API未返回有效的优化结果。");
  }
};