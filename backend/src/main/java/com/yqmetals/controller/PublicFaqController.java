package com.yqmetals.controller;

import com.yqmetals.entity.FaqCategory;
import com.yqmetals.service.FaqService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/public")
public class PublicFaqController {

    private final FaqService faqService;

    public PublicFaqController(FaqService faqService) {
        this.faqService = faqService;
    }

    @GetMapping("/faq")
    public List<FaqCategory> faq() {
        return faqService.publicTree();
    }
}
